import { miniappMessages as t } from '@lg/i18n';
import { type ReactNode, type RefObject, useEffect, useRef, useState } from 'react';
import { haptic } from './controls.js';
import { listenPull, PULL_THRESHOLD } from './pull-gesture.js';
import { fillRing, type PullPhase, PullSpinner } from './pull-spinner.js';
import { useWebApp } from './provider.js';
import { supports, type WebApp } from './telegram.js';

export const PULL_MIN_MS = 500;
export const PULL_MAX_MS = 10_000;
/** Yangilangach yashil ✓ shuncha turadi. */
export const PULL_DONE_MS = 400;
const HOLD = 68;
/** Doiracha tepadan shu joygacha tushadi: 62 px tortilganda chetidan 13 px pastda. */
const BADGE_HIDDEN = 49;
const EASE = '0.28s cubic-bezier(0.2, 0.7, 0.3, 1)';

interface Props {
  enabled?: boolean;
  /** Almashsa (boshqa sahifa) — doiracha darrov yopiladi. */
  page?: string;
  /** Maʼlumotni qayta oladi; qaytgan matn (bor boʻlsa) qisqa xabar boʻlib chiqadi. */
  onRefresh: () => Promise<string | null>;
  children: ReactNode;
}

interface Parts {
  content: RefObject<HTMLDivElement | null>;
  badge: RefObject<HTMLDivElement | null>;
  ring: RefObject<HTMLDivElement | null>;
}

/** Eski Telegramda (vertikal surishni oʻchirib boʻlmaydi) tortish ilovani yopib yuborardi. */
export const canPullIn = (wa: WebApp): boolean =>
  supports(wa, 'verticalSwipes') && Boolean(wa.disableVerticalSwipes);

const still = () => Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);

/** Mazmun va doirachani masofaga qoʻyadi. `smooth` — barmoq qoʻyilgandan keyingi silliq harakat. */
function paint({ content, badge, ring }: Parts, distance: number, smooth: boolean) {
  const [c, b, r] = [content.current, badge.current, ring.current];
  if (!c || !b || !r) return;
  c.style.transition = smooth ? `transform ${EASE}` : '';
  b.style.transition = smooth ? `transform ${EASE}, opacity ${EASE}` : '';
  // Tinch holatda `transform` yoʻq: ichidagi qotirilgan qismlar joyida qoladi
  c.style.transform = distance > 0 && !still() ? `translate3d(0, ${distance}px, 0)` : '';
  b.style.transform = `translateY(${Math.min(distance, PULL_THRESHOLD) - BADGE_HIDDEN}px)`;
  b.style.opacity = String(Math.min(1, distance / 40));
  // Chegarada (62 px) halqaning uchdan ikkisi, oxirigacha tortilsa — toʻla
  fillRing(r, (distance / PULL_THRESHOLD) * 0.65);
}

function phase({ badge }: Parts, value: PullPhase) {
  if (badge.current) badge.current.dataset['phase'] = value;
}

function spin({ ring }: Parts, on: boolean) {
  const r = ring.current;
  if (!r) return;
  r.classList.toggle('animate-spin', on);
  if (on) fillRing(r, 0.3);
}

const wait = <T,>(ms: number, value: T) => new Promise<T>((ok) => setTimeout(ok, ms, value));

/** Kamida 0,5 s koʻrinadi, 10 s dan ortiq osilib qolmaydi. */
async function run(refresh: () => Promise<string | null>): Promise<string | null> {
  const work = refresh().catch(() => t.states.refreshFailed);
  const [notice] = await Promise.all([
    Promise.race([work, wait(PULL_MAX_MS, t.states.refreshSlow)]),
    wait(PULL_MIN_MS, null),
  ]);
  return notice;
}

/** Faqat yangilanganda: yashil ✓. Yangilanmasa chaqirilmaydi — ekran darrov qaytadi. */
async function showDone(parts: Parts) {
  spin(parts, false);
  phase(parts, 'done');
  await wait(PULL_DONE_MS, null);
}

function usePull(p: Props, parts: Parts) {
  const wa = useWebApp();
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const latest = useRef(p);
  latest.current = p;
  const on = canPullIn(wa) && (p.enabled ?? true);
  useEffect(() => {
    if (!on) return;
    let loading = false;
    let turn = 0;
    const close = () => {
      loading = false;
      turn += 1;
      spin(parts, false);
      setBusy(false);
      paint(parts, 0, true);
    };
    const release = async () => {
      loading = true;
      const mine = ++turn;
      setBusy(true);
      setNotice(null);
      haptic(wa).tap();
      phase(parts, 'spin');
      paint(parts, HOLD, true);
      spin(parts, true);
      const text = await run(latest.current.onRefresh);
      if (mine === turn && text === null) await showDone(parts);
      if (mine !== turn) return;
      setNotice(text);
      close();
    };
    const stop = listenPull(() => !loading, {
      move: (distance) => {
        phase(parts, 'pull');
        paint(parts, distance, false);
      },
      end: (distance) => {
        if (distance >= PULL_THRESHOLD) void release();
        else paint(parts, 0, true);
      },
    });
    return () => {
      stop();
      close();
      setNotice(null);
    };
    // `parts` — ref'lar, oʻzgarmaydi
  }, [on, wa, p.page]);
  useEffect(() => {
    if (!notice) return;
    const id = setTimeout(() => setNotice(null), 3500);
    return () => clearTimeout(id);
  }, [notice]);
  return { notice, busy };
}

/**
 * Sahifa tepasida pastga tortilsa — yangilanadi (T-590). Butun ilova qayta yuklanmaydi: nima
 * yangilanishini `onRefresh` hal qiladi, mazmun joyida turadi.
 */
export function PullToRefresh(p: Props) {
  const parts: Parts = {
    content: useRef<HTMLDivElement>(null),
    badge: useRef<HTMLDivElement>(null),
    ring: useRef<HTMLDivElement>(null),
  };
  const { notice, busy } = usePull(p, parts);
  return (
    <>
      <div className="relative z-20 h-0">
        <PullSpinner badge={parts.badge} ring={parts.ring} />
        {busy && (
          <span role="status" className="sr-only">
            {t.states.refreshing}
          </span>
        )}
        {notice && (
          <p
            role="status"
            className="absolute inset-x-3 top-2 rounded-xl bg-warning-bg px-3 py-2 text-center text-sm text-warning shadow-md"
          >
            {notice}
          </p>
        )}
      </div>
      <div ref={parts.content}>{p.children}</div>
    </>
  );
}

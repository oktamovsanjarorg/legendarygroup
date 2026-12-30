import { miniappMessages as t } from '@lg/i18n';
import { LoadingState, PassiveControls } from '@lg/ui-tg';
import { Outlet } from '@tanstack/react-router';
import { MousePointerClick } from 'lucide-react';
import { Suspense, useState } from 'react';
import { chat, staff } from './role-bundles.js';

interface Split {
  list: string;
  List: () => React.JSX.Element;
  /** Shu prefiks bilan boshlanadigan ekranlar o'ng panelda ochiladi. */
  details: readonly string[];
  /** Hech narsa tanlanmaganda roʻyxat butun kenglikda: oʻng tomon boʻsh turmaydi. */
  wide?: boolean;
  /** Telegram kabi butun balandlikdagi ekranlar (Xabarlar): chekkasiz, tanlanmaganda — o'z ko'rsatmasi. */
  Pick?: () => React.JSX.Element;
}

/** Keng ekranda ro'yxat + tafsilot (T-164): qaysi ro'yxat qaysi ekranlar bilan yonma-yon. */
export const SPLITS: readonly Split[] = [
  { list: '/staff/search', List: staff('StaffSearchPage'), details: ['/staff/student/'] },
  {
    list: '/staff/debtors',
    List: staff('StaffDebtorsPage'),
    details: ['/staff/student/'],
    wide: true,
  },
  {
    list: '/staff/payments',
    List: staff('StaffPaymentsPage'),
    details: ['/staff/payments/', '/staff/student/'],
    wide: true,
  },
  {
    list: '/staff/reports',
    List: staff('StaffReportsPage'),
    details: ['/staff/reports/', '/staff/forecasts'],
    wide: true,
  },
  { list: '/staff/leads', List: staff('StaffLeadsPage'), details: ['/staff/leads/'] },
  { list: '/staff/approvals', List: staff('StaffApprovalsPage'), details: ['/staff/approvals/'] },
  { list: '/staff/groups', List: staff('StaffGroupsPage'), details: ['/staff/groups/'] },
  {
    list: '/staff/chat',
    List: chat('ChatThreadsPage'),
    details: ['/staff/chat/'],
    Pick: chat('ChatPickPage'),
  },
  { list: '/staff/people', List: staff('StaffPeoplePage'), details: ['/staff/people/'] },
  {
    list: '/staff/announcements',
    List: staff('StaffAnnouncementsPage'),
    details: ['/staff/announcements/'],
  },
];

const opens = (s: Split, path: string) => s.details.some((d) => path.startsWith(d));

/**
 * Joriy yo'l uchun split: ro'yxatning o'zi yoki uning tafsiloti. Tafsilotda chap panel — oxirgi
 * ochilgan mos ro'yxat (qarzdorlardan kelgan bo'lsa — qarzdorlar), aks holda birinchi mosi.
 */
export function resolveSplit(
  path: string,
  last: Split | null,
): { split: Split; detail: boolean } | null {
  const own = SPLITS.find((s) => s.list === path);
  if (own) return { split: own, detail: false };
  if (last && opens(last, path)) return { split: last, detail: true };
  const first = SPLITS.find((s) => opens(s, path));
  return first ? { split: first, detail: true } : null;
}

/** Yon menyuda belgilanadigan yoʻl: qarzdorlardan ochilgan karta — «Oʻquvchilar» emas, «Qarzdorlar».
 * Roʻyxatning ichki yoʻli: boʻlim belgilanadi, bosilsa esa tafsilotdan roʻyxatga qaytaradi. */
export const sidePath = (path: string, r: ReturnType<typeof resolveSplit>) =>
  r?.detail ? `${r.split.list}/detail` : path;

export function useSplit(path: string) {
  const [last, setLast] = useState<Split | null>(null);
  const r = resolveSplit(path, last);
  if (r && r.split !== last) setLast(r.split);
  return r;
}

function PickHint() {
  return (
    <div className="flex h-full items-center justify-center p-8">
      <div className="flex max-w-xs flex-col items-center gap-3 text-center">
        <span className="flex size-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
          <MousePointerClick className="size-7" aria-hidden />
        </span>
        <p className="text-sm text-text-muted">{t.split.pick}</p>
      </div>
    </div>
  );
}

const PANE = 'sticky top-14 h-[calc(100vh-3.5rem)] shrink-0 overflow-y-auto border-r border-border';

function listLook(split: Split, detail: boolean) {
  if (split.Pick) return { box: `${PANE} w-[360px]`, body: 'h-full' };
  if (split.wide && !detail)
    return { box: 'min-w-0 flex-1', body: 'mx-auto w-full max-w-5xl px-4 py-3' };
  return { box: `${PANE} w-[340px] xl:w-[380px] min-[1400px]:w-[420px]`, body: 'px-2 pt-2' };
}

/** Chapda ro'yxat (tafsilotda — Telegram tugmalari passiv), o'ngda tafsilot yoki ko'rsatma. */
export function SplitView({ split, detail }: { split: Split; detail: boolean }) {
  const { List, Pick } = split;
  // Xabarlar (Pick bor) — Telegram kabi: 360 px ro'yxat, o'ngda chekkasiz butun balandlikdagi suhbat.
  const full = Boolean(Pick);
  const look = listLook(split, detail);
  return (
    <div className={`flex min-h-[calc(100vh-3.5rem)] ${full ? 'lg-chat-split' : ''}`}>
      <section aria-label={t.split.list} className={look.box}>
        <div className={look.body}>
          <PassiveControls active={detail}>
            <Suspense fallback={<LoadingState />}>
              <List key={split.list} />
            </Suspense>
          </PassiveControls>
        </div>
      </section>
      {(detail || !split.wide) && (
        <div className={`min-w-0 flex-1 ${full ? 'h-[calc(100vh-3.5rem)]' : ''}`}>
          {detail ? (
            <div className={full ? 'h-full' : 'mx-auto max-w-3xl px-4 py-3'}>
              <Outlet />
            </div>
          ) : Pick ? (
            <Suspense fallback={<LoadingState />}>
              <Pick />
            </Suspense>
          ) : (
            <PickHint />
          )}
        </div>
      )}
    </div>
  );
}

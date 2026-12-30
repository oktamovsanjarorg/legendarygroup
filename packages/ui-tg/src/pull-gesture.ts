/**
 * «Pastga tortib yangilash» imo-ishorasi (T-590). Faqat teginish (`touch*`) — sichqoncha bilan
 * ishlamaydi. `touchmove` passiv emas, lekin u faqat sahifa tepasida boshlangan teginishga, shu
 * teginish davomida ulanadi: oddiy surilish sekinlashmaydi.
 */
import { isTypingField } from './desk.js';

/** Shuncha (px) tushganda qoʻyib yuborilsa — yangilanadi. */
export const PULL_THRESHOLD = 62;
export const PULL_MAX = 100;
/** Bundan kichik siljish — bosish hisoblanadi. */
const SLOP = 6;
const TEXT_TYPES = new Set(['', 'text', 'tel', 'number', 'password', 'email', 'url']);

/** Qarshilik: tortilgan sari sekinroq, `PULL_MAX`dan oshmaydi. */
export const pullDistance = (dy: number): number =>
  dy <= SLOP ? 0 : PULL_MAX * (1 - Math.exp(-(dy - SLOP) / 160));

/** Yozilgan matn yoki ochiq klaviatura — tortish oʻchiq, yozilgani joyida qoladi. */
function writing(doc: Document): boolean {
  const focused = doc.activeElement;
  if (focused && isTypingField(focused)) return true;
  const fields = doc.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('input, textarea');
  return [...fields].some((f) => {
    const text = f.tagName === 'TEXTAREA' || TEXT_TYPES.has(f.getAttribute('type') ?? '');
    return text && !f.readOnly && f.value !== '';
  });
}

/** Ichida oʻzi surilgan blok yoki qotirilgan qism (pastki menyu, tugma) ustidan boshlanganmi. */
function insideBlocked(target: Element): boolean {
  if (target.closest('nav, [data-action-bar]')) return true;
  for (let el: Element | null = target; el && el !== el.ownerDocument.body; el = el.parentElement) {
    if (el.scrollTop > 0 || getComputedStyle(el).position === 'fixed') return true;
  }
  return false;
}

export function canStartPull(target: EventTarget | null): boolean {
  if (!(target instanceof Element) || window.scrollY > 0) return false;
  const doc = target.ownerDocument;
  // Ochiq oyna yoki ekranning oʻzi taqiqlagan (`data-no-pull`: test ishlash)
  if (doc.querySelector('[aria-modal="true"], [role="alertdialog"], [data-no-pull]')) return false;
  return !writing(doc) && !insideBlocked(target);
}

export interface PullHandlers {
  move(distance: number): void;
  /** `distance` — qoʻyib yuborilgandagi masofa; bekor boʻlsa 0. */
  end(distance: number): void;
}

/** Tortishdan keyingi «bosildi» hodisasi tugmani ishga tushirmaydi. */
function swallowClick() {
  const stop = (e: Event) => {
    e.stopPropagation();
    e.preventDefault();
  };
  window.addEventListener('click', stop, true);
  setTimeout(() => window.removeEventListener('click', stop, true), 350);
}

/** Bitta teginish: tik pastga boʻlsa — tortish, aks holda darrov qoʻyib yuboriladi. */
function track(start: Touch, on: PullHandlers, done: () => void): () => void {
  let distance = 0;
  let pulling = false;
  const detach = () => {
    document.removeEventListener('touchmove', move);
    document.removeEventListener('touchend', up);
    document.removeEventListener('touchcancel', cancel);
    done();
  };
  const finish = (at: number) => {
    detach();
    if (pulling) on.end(at);
  };
  const cancel = () => finish(0);
  const up = () => {
    if (distance > 0) swallowClick();
    finish(distance);
  };
  function move(e: TouchEvent) {
    const t = e.touches[0];
    if (!t || e.touches.length > 1) return cancel();
    const dy = t.clientY - start.clientY;
    const sideways = Math.abs(t.clientX - start.clientX) > Math.abs(dy);
    // Brauzer surishni boshlab yuborgan (`cancelable` emas) — aralashmaymiz
    if (!pulling && (dy <= 0 || sideways || !e.cancelable)) return cancel();
    pulling = true;
    if (e.cancelable) e.preventDefault();
    distance = pullDistance(dy);
    on.move(distance);
  }
  document.addEventListener('touchmove', move, { passive: false });
  document.addEventListener('touchend', up);
  document.addEventListener('touchcancel', cancel);
  return cancel;
}

/** Butun sahifada tinglaydi; qaytgan funksiya — uzish. */
export function listenPull(can: () => boolean, on: PullHandlers): () => void {
  let active: (() => void) | null = null;
  const down = (e: TouchEvent) => {
    const t = e.touches[0];
    if (active || !t || e.touches.length > 1 || !can() || !canStartPull(e.target)) return;
    active = track(t, on, () => (active = null));
  };
  document.addEventListener('touchstart', down, { passive: true });
  return () => {
    document.removeEventListener('touchstart', down);
    active?.();
  };
}

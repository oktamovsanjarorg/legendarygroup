import { type KeyboardEvent, type RefObject, useEffect, useRef } from 'react';

const FOCUSABLE = 'button:not(:disabled), a[href], input:not([hidden]), textarea';

/** Keng ekran va sichqoncha: fokus oʻzi koʻchsa telefondagidek klaviatura ochilib ketmaydi. */
export const isDesk = (): boolean =>
  window.matchMedia?.('(min-width: 900px) and (hover: hover) and (pointer: fine)').matches === true;

/** Fokusni `step` ga suradi (chetda toʻxtaydi). */
function move(all: readonly HTMLElement[], step: number): void {
  const at = all.findIndex((x) => x === document.activeElement);
  all[Math.min(all.length - 1, Math.max(0, at + step))]?.focus();
}

/** ↑ ↓ — roʻyxat qatorlari boʻylab (qidiruvdan ↓ — birinchi qatorga), Enter — brauzerning oʻzida. */
export function rowKeys(e: KeyboardEvent<HTMLElement>): void {
  const step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
  const from = e.target as HTMLElement;
  // Oyna `body`da: uning tugmalari ostidagi roʻyxatni yurgizmaydi (React hodisasi yuqoriga chiqadi).
  if (!step || !e.currentTarget.contains(from)) return;
  if (!from.matches('.u-cr-b, input[type="search"]')) return;
  e.preventDefault();
  move([...e.currentTarget.querySelectorAll<HTMLElement>('.u-cr-b')], step);
}

/** ← → — papkalar boʻylab. */
export function tabKeys(e: KeyboardEvent<HTMLElement>): void {
  const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
  if (!step) return;
  e.preventDefault();
  move([...e.currentTarget.querySelectorAll<HTMLElement>('[role="tab"]')], step);
}

/** Kompyuterda oyna: fokus ichiga tushadi, Tab chiqib ketmaydi, yopilgach oldingi joyiga qaytadi. */
export function useDialogFocus(box: RefObject<HTMLElement | null>): void {
  useEffect(() => {
    const el = box.current;
    if (!el || !isDesk()) return;
    const before = document.activeElement;
    (el.querySelector<HTMLElement>('input, textarea') ?? el).focus();
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key !== 'Tab') return;
      const all = [...el.querySelectorAll<HTMLElement>(FOCUSABLE)];
      const at = document.activeElement;
      const out = e.shiftKey ? at === all[0] || at === el : at === all.at(-1);
      if (!out) return;
      e.preventDefault();
      (e.shiftKey ? all.at(-1) : all[0])?.focus();
    };
    el.addEventListener('keydown', onKey);
    return () => {
      el.removeEventListener('keydown', onKey);
      if (before instanceof HTMLElement && before.isConnected) before.focus();
    };
  }, [box]);
}

/** Kompyuterda suhbat ochilishi bilan yozish mumkin. */
export function useDeskFocus<T extends HTMLElement>(): RefObject<T | null> {
  const field = useRef<T>(null);
  useEffect(() => {
    if (isDesk()) field.current?.focus();
  }, []);
  return field;
}

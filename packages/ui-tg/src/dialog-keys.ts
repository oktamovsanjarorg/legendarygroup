import { type RefObject, useEffect, useRef } from 'react';
import { WIDE_QUERY } from './desk.js';

const FOCUSABLE =
  'button:not(:disabled), a[href], input:not(:disabled), textarea:not(:disabled), select:not(:disabled), [tabindex="0"]';
const FIELD = 'input[type=text]:not(:disabled), input[type=tel]:not(:disabled)';

const isWide = () => !!window.matchMedia?.(WIDE_QUERY).matches;

/** Tab oyna ichida aylanadi: ostidagi sahifaga oʻtib ketmaydi. */
function keepTabInside(el: HTMLElement, e: KeyboardEvent) {
  if (e.key !== 'Tab' || e.defaultPrevented) return;
  const all = [...el.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(
    (x) => !x.closest('[hidden]'),
  );
  const edge = e.shiftKey ? all[0] : all.at(-1);
  const at = document.activeElement;
  if (at !== edge && !(e.shiftKey && at === el)) return;
  e.preventDefault();
  (e.shiftKey ? all.at(-1) : all[0])?.focus();
}

/**
 * Kompyuterda ochiq oyna klaviatura bilan ishlaydi (T-558): fokus ichiga (yozish maydoni boʻlsa —
 * oʻshanga) tushadi, yopilgach ochgan tugmasiga qaytadi. Telefonda hech narsa qilmaydi: aks holda
 * klaviatura oʻzidan-oʻzi ochilardi.
 */
export function useDialogFocus(open = true): RefObject<HTMLDivElement | null> {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!open || !el || !isWide()) return;
    const before = document.activeElement;
    if (!el.contains(before)) (el.querySelector<HTMLElement>(FIELD) ?? el).focus();
    const onKey = (e: KeyboardEvent) => keepTabInside(el, e);
    el.addEventListener('keydown', onKey);
    return () => {
      el.removeEventListener('keydown', onKey);
      if (before instanceof HTMLElement && before.isConnected) before.focus();
    };
  }, [open]);
  return ref;
}

/** Esc faqat eng ustki qatlamni yopadi, ostidagi oynani emas. */
export function useTopEscape(open: boolean, onClose: () => void) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.stopImmediatePropagation();
      onClose();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [open, onClose]);
}

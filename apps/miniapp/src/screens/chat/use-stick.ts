import { type RefObject, useEffect, useLayoutEffect, useRef } from 'react';

const NEAR_PX = 80;
/** O'qib turgan joy, tarixdagi sahifa bo'yicha: kartadan «orqaga» qaytganda o'sha joy ochiladi. Oxirida — yo'q. */
const places = new Map<string, number>();
const fromEnd = (el: HTMLElement) => el.scrollHeight - el.scrollTop - el.clientHeight;

/**
 * Yozishma oxirida turadi: ochilganda, yangi xabar kelganda va klaviatura ochilganda (tepaga aylantirib o'qiyotgan
 * bo'lsa — joyidan qo'zg'almaydi). Tepaga oldingi xabarlar qo'shilsa, ko'rinib turgan joy siljimaydi; o'zim yozsam
 * doim oxiriga tushadi.
 */
export function useStick(
  box: RefObject<HTMLElement | null>,
  a: { page: string; first: string; last: string; mine: boolean },
): void {
  const state = useRef({ end: true, first: a.first, last: '', height: 0 });
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const s = state.current;
    const added = s.last !== a.last;
    const kept = s.last === '' ? places.get(a.page) : undefined;
    if (kept !== undefined) el.scrollTop = kept;
    else if (s.end || (added && a.mine)) el.scrollTop = el.scrollHeight;
    else if (s.first !== a.first) el.scrollTop += el.scrollHeight - s.height;
    s.end = fromEnd(el) < NEAR_PX;
    Object.assign(s, { first: a.first, last: a.last, height: el.scrollHeight });
  }, [box, a.page, a.first, a.last, a.mine]);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const s = state.current;
    const onScroll = () => {
      s.end = fromEnd(el) < NEAR_PX;
      if (s.end) places.delete(a.page);
      else places.set(a.page, el.scrollTop);
    };
    const resize = new ResizeObserver(() => {
      if (s.end) el.scrollTop = el.scrollHeight;
    });
    el.addEventListener('scroll', onScroll, { passive: true });
    resize.observe(el);
    // Ovoz va rasm keyin yuklanadi: pufak kattalashsa ham oxirgi xabar koʻrinib turadi.
    for (const bubble of el.children) resize.observe(bubble);
    return () => {
      el.removeEventListener('scroll', onScroll);
      resize.disconnect();
    };
  }, [box, a.page, a.first, a.last]);
}

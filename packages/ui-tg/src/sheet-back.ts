import { useLayoutEffect, useRef } from 'react';

/** Ochiq oynalar: Telegram «Orqaga» sahifadan chiqarmay, avval eng ustidagisini yopadi. */
const open: { close: () => void }[] = [];

/** `true` — oyna yopildi, sahifa oʻzgarmasin. */
export function closeTopSheet(): boolean {
  const top = open.at(-1);
  top?.close();
  return top !== undefined;
}

/** `BottomSheet` va `ActionSheet` buni oʻzi chaqiradi; oʻz oynasini chizgan joy — alohida. */
export function useSheetBack(onClose: () => void, on = true): void {
  const latest = useRef(onClose);
  latest.current = onClose;
  // Layout effekt: oyna yoʻqolishi bilan hisobdan ham chiqadi, tez bosilgan «Orqaga» behuda ketmaydi.
  useLayoutEffect(() => {
    if (!on) return;
    const me = { close: () => latest.current() };
    open.push(me);
    return () => void open.splice(open.indexOf(me), 1);
  }, [on]);
}

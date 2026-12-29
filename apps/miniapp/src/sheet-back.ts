import { useEffect, useRef } from 'react';

/** Ochiq oynalar: Telegram «Orqaga» sahifadan chiqarmay, avval eng ustidagisini yopadi. */
const open: { close: () => void }[] = [];

/** `true` — oyna yopildi, sahifa oʻzgarmasin. */
export function closeTopSheet(): boolean {
  const top = open.at(-1);
  top?.close();
  return top !== undefined;
}

export function useSheetBack(onClose: () => void): void {
  const latest = useRef(onClose);
  latest.current = onClose;
  useEffect(() => {
    const me = { close: () => latest.current() };
    open.push(me);
    return () => void open.splice(open.indexOf(me), 1);
  }, []);
}

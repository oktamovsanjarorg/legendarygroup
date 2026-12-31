import { createContext, useContext } from 'react';
import { useWide } from '@lg/ui-tg';

/** `true` — ro'yxat tafsilot yonida tor turibdi (jadval sig'maydi, ixcham qatorlar chiziladi). */
export const NarrowList = createContext(false);
export const useNarrowList = () => useContext(NarrowList);

/** Roʻyxat butun enda (kompyuter, yonida tafsilot yoʻq) — jadval chiziladi. */
export function useDeskList(): boolean {
  const wide = useWide();
  const narrow = useNarrowList();
  return wide && !narrow;
}

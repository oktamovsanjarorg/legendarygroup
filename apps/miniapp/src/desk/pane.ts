import { createContext, useContext } from 'react';

/** `true` — ro'yxat tafsilot yonida tor turibdi (jadval sig'maydi, ixcham qatorlar chiziladi). */
export const NarrowList = createContext(false);
export const useNarrowList = () => useContext(NarrowList);

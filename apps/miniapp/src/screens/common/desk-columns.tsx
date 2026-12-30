import type { ReactNode } from 'react';

const GRID =
  'flex flex-col @2xl:grid @2xl:auto-cols-fr @2xl:grid-flow-col @2xl:items-start @2xl:has-[>:empty]:max-w-2xl';
const COLUMN = 'flex min-w-0 flex-col empty:hidden';

/**
 * Telefonda ketma-ket, kompyuterda yonma-yon ikki ustun — tartib bir xil, chapdagisi avval
 * (11-ux §4.11; sahifada `desk:@container` boʻlishi kerak). Bir ustun boʻsh boʻlsa, ikkinchisi
 * joyida qoladi, lekin butun enga choʻzilmaydi.
 */
export function DeskColumns(p: {
  left: ReactNode;
  right: ReactNode;
  /** Telefonda boʻlimlar orasi zichroq (jadval, testlar). */
  tight?: boolean;
}) {
  const gap = p.tight ? 'gap-3.5 desk:gap-5' : 'gap-5';
  return (
    <div className={`${GRID} ${gap}`}>
      <div className={`${COLUMN} ${gap}`}>{p.left}</div>
      <div className={`${COLUMN} ${gap}`}>{p.right}</div>
    </div>
  );
}

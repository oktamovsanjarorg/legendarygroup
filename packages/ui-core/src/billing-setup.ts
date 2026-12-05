import type { StudentBillingSetupRequest } from '@lg/contracts';

/**
 * Boshlang'ich holat (T-145, Q-94): kelgan sana va tizimdan oldingi to'lanmagan oylar.
 * Mini App MS-05b va web W-06 — bir xil qoida.
 */
export interface SetupGroup {
  enrollmentId: string;
  groupId: string;
  name: string;
  price: bigint;
}

export interface SetupRow {
  startDate: string;
  /** To'lanmagan oylar: davr → summa (`null` — summa hali kiritilmagan). */
  unpaid: Readonly<Record<string, bigint | null>>;
}

/** Kelgan oydan o'tgan oygacha (joriy oy — tizim o'zi hisoblaydi). */
export function monthsBefore(startDate: string, today: string): string[] {
  const out: string[] = [];
  const end = today.slice(0, 7);
  let [y, m] = startDate.slice(0, 7).split('-').map(Number) as [number, number];
  for (let p = startDate.slice(0, 7); p < end;) {
    out.push(p);
    m += 1;
    if (m > 12) [y, m] = [y + 1, 1];
    p = `${y}-${String(m).padStart(2, '0')}`;
  }
  return out;
}

/** Ekran holati → API so'rovi; summasiz yoki diapazondan tashqari oylar tashlanadi. */
export function setupRequest(
  groups: readonly SetupGroup[],
  rows: Readonly<Record<string, SetupRow>>,
  today: string,
): StudentBillingSetupRequest {
  const enrollments = [];
  const openingDebts = [];
  for (const g of groups) {
    const r = rows[g.enrollmentId];
    if (!r) continue;
    enrollments.push({ enrollmentId: g.enrollmentId, startDate: r.startDate });
    const months = new Set(monthsBefore(r.startDate, today));
    for (const [period, amount] of Object.entries(r.unpaid))
      if (months.has(period) && amount !== null && amount > 0n)
        openingDebts.push({ enrollmentId: g.enrollmentId, period, amount: amount.toString() });
  }
  return { enrollments, openingDebts };
}

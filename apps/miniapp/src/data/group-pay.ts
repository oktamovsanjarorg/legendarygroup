import type { GroupPaymentRow, GroupPaymentsResponse, GroupPayStatus } from '@lg/contracts';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useApi } from './deps.js';

export interface GroupPayRow {
  studentId: string;
  name: string;
  code: number;
  due: bigint;
  paid: bigint;
  status: GroupPayStatus;
  /** «Toʻladi» summasi (BR-12 — shu oygacha qoldiq); `0n` — tugma yoʻq. */
  toClose: bigint;
  /** `toClose` ichidagi oldingi oylar qarzi. */
  olderDebt: bigint;
  /** `toClose` qaysi oylarniki, eskisidan boshlab (T-530). */
  debtPeriods: readonly string[];
  /** `toClose` ichida shu oyning boshqa guruhdagi qarzi. */
  otherDebt: bigint;
  /** Hali hisobga oʻtmagan toʻlov (T-240). */
  advance: bigint;
  /** Qaysi kungacha toʻlangan (BR-40). */
  paidUntil: string | null;
  /** Eng eski ochiq hisob muddatidan necha kun oʻtgan. */
  overdueDays: number;
}

export interface GroupPay {
  unpaid: readonly GroupPayRow[];
  paid: readonly GroupPayRow[];
  /** Shu oyga hisob yozilmagan va qarzi yoʻq. */
  noBill: readonly GroupPayRow[];
  paidCount: number;
  billedCount: number;
  collected: bigint;
}

/** «Toʻladi» summasi nimadan iborat (T-527): shu oy + eski oylar + shu oy boshqa guruhda. */
function debtParts(x: GroupPaymentRow) {
  const toClose = BigInt(x.toClose);
  const olderDebt = BigInt(x.olderDebt);
  const other = toClose - olderDebt - (BigInt(x.due) - BigInt(x.paid));
  return { toClose, olderDebt, otherDebt: other > 0n ? other : 0n };
}

const isUnpaid = (r: GroupPayRow) =>
  r.toClose > 0n || r.status === 'unpaid' || r.status === 'partial';

/** API (pul — string) → ekran (bigint). Boʻlim ichida — server tartibida (ism, A–Z). */
export const groupPay = (r: GroupPaymentsResponse): GroupPay => {
  const rows = r.rows.map((x) => ({
    ...debtParts(x),
    debtPeriods: x.debtPeriods,
    studentId: x.studentId,
    name: x.fullName,
    code: x.code,
    due: BigInt(x.due),
    paid: BigInt(x.paid),
    status: x.status,
    advance: BigInt(x.advance),
    paidUntil: x.paidUntil,
    overdueDays: x.overdueDays,
  }));
  return {
    unpaid: rows.filter(isUnpaid),
    paid: rows.filter((x) => !isUnpaid(x) && x.status === 'paid'),
    noBill: rows.filter((x) => !isUnpaid(x) && x.status === 'none'),
    paidCount: r.totals.paidCount,
    billedCount: r.totals.billedCount,
    collected: BigInt(r.totals.collected),
  };
};

/** T-225: guruh + oy holati. `billing` kaliti — toʻlovdan keyin oʻzi yangilanadi. */
export function useGroupPayments(groupId: string | null, period: string) {
  const api = useApi();
  return useQuery({
    queryKey: ['billing', 'group-payments', groupId, period],
    queryFn: async () =>
      groupPay(
        await api.request<GroupPaymentsResponse>(
          `/billing/group-payments?${new URLSearchParams({ groupId: groupId ?? '', period }).toString()}`,
        ),
      ),
    enabled: groupId !== null,
    placeholderData: keepPreviousData,
  });
}

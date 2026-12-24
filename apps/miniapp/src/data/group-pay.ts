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
}

export interface GroupPay {
  rows: readonly GroupPayRow[];
  paidCount: number;
  billedCount: number;
  debtorCount: number;
  collected: bigint;
}

/** «Toʻladi» summasi nimadan iborat (T-527): shu oy + eski oylar + shu oy boshqa guruhda. */
function debtParts(x: GroupPaymentRow) {
  const toClose = BigInt(x.toClose);
  const olderDebt = BigInt(x.olderDebt);
  const other = toClose - olderDebt - (BigInt(x.due) - BigInt(x.paid));
  return { toClose, olderDebt, otherDebt: other > 0n ? other : 0n };
}

/** Tartib (T-530): qarzdorlar, toʻlaganlar, hisobi yoʻqlar. */
function rank(r: GroupPayRow): number {
  if (r.toClose > 0n || r.status === 'unpaid' || r.status === 'partial') return 0;
  return r.status === 'paid' ? 1 : 2;
}

/** API (pul — string) → ekran (bigint). Bir xil holatdagilar — server tartibida (ism, A–Z). */
export const groupPay = (r: GroupPaymentsResponse): GroupPay => ({
  rows: r.rows
    .map((x) => ({
      ...debtParts(x),
      debtPeriods: x.debtPeriods,
      studentId: x.studentId,
      name: x.fullName,
      code: x.code,
      due: BigInt(x.due),
      paid: BigInt(x.paid),
      status: x.status,
      advance: BigInt(x.advance),
    }))
    .sort((a, b) => rank(a) - rank(b)),
  paidCount: r.totals.paidCount,
  billedCount: r.totals.billedCount,
  debtorCount: r.totals.debtorCount,
  collected: BigInt(r.totals.collected),
});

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

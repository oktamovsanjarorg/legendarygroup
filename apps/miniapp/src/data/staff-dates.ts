import {
  DATES_MIN,
  type EnrollmentDatesInput,
  type EnrollmentDatesResult,
  type EnrollmentDto,
} from '@lg/contracts';
import { capitalize, formatMoney, formatPeriod, miniappMessages as t, monthName } from '@lg/i18n';
import { ApiError } from '@lg/ui-core';
import { useQuery } from '@tanstack/react-query';
import { useApi } from './deps.js';
import { addDays } from './time.js';
import type { StaffCall } from './staff-call.js';

const c = t.staffDates;
const path = (id: string) => `/billing/enrollments/${id}/dates`;

type Current = Pick<EnrollmentDto, 'startDate' | 'endDate'>;

/** Yozib tugatilgan va haqiqatan o'zgargan sana — shundagina serverdan so'raladi. */
export function datesReady(now: Current, next: EnrollmentDatesInput): boolean {
  const moved = next.startDate !== now.startDate || next.endDate !== now.endDate;
  return (
    moved && next.startDate >= DATES_MIN && (next.endDate === null || next.endDate >= DATES_MIN)
  );
}

/** Guruh almashgan: shu aʼzolik koʻchirib tugagan yoki koʻchirib ochilgan. */
export const atTransfer = (e: EnrollmentDto, all: readonly EnrollmentDto[]): boolean =>
  e.endReason === 'transferred' ||
  all.some(
    (o) =>
      o.endReason === 'transferred' && o.endDate !== null && addDays(o.endDate, 1) === e.startDate,
  );

/** T-537: sana tuzatilsa hisob qancha bo'lishi — server saqlashdagi hisobning o'zi bilan aytadi. */
export function useDatesPreview(id: string, next: EnrollmentDatesInput, enabled: boolean) {
  const api = useApi();
  return useQuery({
    queryKey: ['staff', 'dates', id, next.startDate, next.endDate],
    queryFn: () =>
      api.request<EnrollmentDatesResult>(`${path(id)}/preview`, { method: 'POST', body: next }),
    enabled,
    // Pul: eskirgan summa ko'rsatilmasin (tasdiqda server baribir solishtiradi)
    staleTime: 0,
    gcTime: 0,
    retry: false,
  });
}

/** Tasdiqda ko'rilgan summalar ham ketadi — o'rtada o'zgargan bo'lsa server yozmaydi. */
export const correctDatesCall = (
  id: string,
  next: EnrollmentDatesInput,
  seen: EnrollmentDatesResult,
): StaffCall => ({
  path: path(id),
  body: { ...next, expected: seen.months.map(({ period, after }) => ({ period, after })) },
});

const fill = (text: string, v: { before: string; after: string }) =>
  text
    .replace('{before}', formatMoney(BigInt(v.before), { withCurrency: false }))
    .replace('{after}', formatMoney(BigInt(v.after)));

/** «Dekabr hisobi 103 000 → 450 000 soʻm boʻladi»; boshqa yil bo'lsa — yili bilan. */
export function datesLines(r: EnrollmentDatesResult, today: string): string[] {
  const name = (period: string) =>
    period.slice(0, 4) === today.slice(0, 4)
      ? capitalize(monthName(period))
      : capitalize(formatPeriod(period));
  const lines = r.months.map((m) => fill(c.month.replace('{month}', name(m.period)), m));
  if (lines.length === 0) return [c.same];
  if (r.debt.before !== r.debt.after) lines.push(fill(c.debt, r.debt));
  if (r.advance.before !== r.advance.after) lines.push(fill(c.advance, r.advance));
  return lines;
}

export interface DatesRow {
  key: string;
  label: string;
  before: bigint;
  after: bigint;
  /** Hisob oyi; jami qatorlarida yoʻq. */
  period?: string;
  /** Asosiy qator — xodim aynan shuni oladi. */
  main: boolean;
}

const rowOf = (key: string, label: string, v: { before: string; after: string }) => ({
  key,
  label,
  before: BigInt(v.before),
  after: BigInt(v.after),
});

/**
 * Toʻlov oynasidagi solishtirish (T-560): bitta oy va qarz shu oyniki boʻlsa — bitta qator
 * «Dekabr qarzi»; aks holda har oy alohida, keyin jami qarz va ortiqcha toʻlov.
 */
export function datesRows(r: EnrollmentDatesResult, today: string): DatesRow[] {
  const p = t.payPanel;
  const name = (period: string) =>
    capitalize(period.slice(0, 4) === today.slice(0, 4) ? monthName(period) : formatPeriod(period));
  const [only] = r.months;
  const extra = r.advance.before !== r.advance.after;
  const advance = extra ? [{ ...rowOf('advance', p.extra, r.advance), main: false }] : [];
  const single =
    r.months.length === 1 && only?.before === r.debt.before && only.after === r.debt.after;
  if (only && single)
    return [
      {
        ...rowOf(only.period, p.monthDebt.replace('{month}', name(only.period)), only),
        period: only.period,
        main: true,
      },
      ...advance,
    ];
  const months = r.months.map((m) => ({
    ...rowOf(m.period, p.monthBill.replace('{month}', name(m.period)), m),
    period: m.period,
    main: false,
  }));
  const debt =
    r.debt.before === r.debt.after ? [] : [{ ...rowOf('debt', p.totalDebt, r.debt), main: true }];
  return [...months, ...debt, ...advance];
}

/** Yopilgan oy — qaysi oy ekani bilan; boshqa xatolar o'z matni bilan (`null`). */
export function closedMonthText(error: unknown): string | null {
  if (!(error instanceof ApiError) || error.code !== 'DATE_IN_CLOSED_MONTH') return null;
  const { period } = (error.details ?? {}) as { period?: string };
  return period ? c.closed.replace('{month}', capitalize(formatPeriod(period))) : null;
}

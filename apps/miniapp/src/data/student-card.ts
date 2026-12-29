import type { Invoice, StudentResultsResponse } from '@lg/contracts';
import { capitalize, formatDate, formatMoney, miniappMessages as t, monthName } from '@lg/i18n';
import { useQuery } from '@tanstack/react-query';
import { useApi, useClock } from './deps.js';
import { decimalText } from './results-format.js';
import { spanRange, useStudentResults } from './results.js';
import { atTashkent } from './time.js';

/** Oʻquvchi kartasidagi sonlar va oylar (T-552) — hammasi serverdan, bu yerda faqat koʻrinish. */

export interface CardResults {
  attendancePct: number | null;
  came: number;
  marked: number;
  homeworkPct: number | null;
  /** Oxirgi ball olgan testi: «29/30». */
  lastTest: string | null;
}

type Groups = StudentResultsResponse['groups'];

/** Hamma guruhidagi eng yangi, balli bor test. */
export function lastTestText(groups: Groups): string | null {
  const last = groups
    .flatMap((g) => g.tests)
    .filter((x) => x.score !== null)
    .reduce<Groups[number]['tests'][number] | null>(
      (a, b) => (a && a.date >= b.date ? a : b),
      null,
    );
  return last?.score == null ? null : `${decimalText(last.score)}/${decimalText(last.maxScore)}`;
}

/**
 * Davomat va uyga vazifa — shu oy («Natijalar» sahifasi ham shu oydan ochiladi, son bir xil).
 * Bu oy test boʻlmagan boʻlsa, oxirgisi uch oy ichidan olinadi.
 */
export function useCardResults(studentId: string): { ready: boolean; data: CardResults | null } {
  const period = useClock().today().slice(0, 7);
  const month = useStudentResults(studentId, spanRange(period, 1));
  const own = month.data ? lastTestText(month.data.groups) : null;
  const older = useStudentResults(
    studentId,
    spanRange(period, 3),
    month.data !== undefined && own === null,
  );
  if (!month.data) return { ready: month.isError, data: null };
  const o = month.data.overall;
  return {
    ready: own !== null || !older.isPending,
    data: {
      attendancePct: o.attendancePct,
      came: o.present + o.late,
      marked: o.marked,
      homeworkPct: o.homework.pct,
      lastTest: own ?? (older.data ? lastTestText(older.data.groups) : null),
    },
  };
}

export interface CardMonth {
  invoiceId: string;
  /** «Okt». */
  name: string;
  /** Ming soʻmda: «800», «347,5». */
  amount: string;
  status: Invoice['status'];
}

const MONTHS_SHOWN = 3;

/** Ming soʻmda, bitta oʻnlik bilan; aniq summa — oyni bosganda. */
export function thousandsText(v: bigint): string {
  const whole = formatMoney(v / 1000n, { withCurrency: false });
  const tenth = (v % 1000n) / 100n;
  return tenth === 0n ? whole : `${whole},${tenth}`;
}

/** Oxirgi uch oy hisobi, eskisidan yangisiga; bekor qilingani va 0 soʻmlisi chiqmaydi. */
export const cardMonths = (invoices: readonly Invoice[]): CardMonth[] =>
  invoices
    .filter((i) => i.status !== 'void' && BigInt(i.total) > 0n)
    .sort((a, b) => a.period.localeCompare(b.period))
    .slice(-MONTHS_SHOWN)
    .map((i) => ({
      invoiceId: i.id,
      name: capitalize(monthName(i.period)).slice(0, 3),
      amount: thousandsText(BigInt(i.total)),
      status: i.status,
    }));

export function useCardMonths(studentId: string, enabled: boolean) {
  const api = useApi();
  return useQuery({
    queryKey: ['staff', 'payments', 'invoices', studentId],
    enabled,
    queryFn: async () =>
      cardMonths(
        await api.request<Invoice[]>(`/billing/invoices?studentId=${studentId}&limit=100`),
      ),
  });
}

/** «1-oktabrdan beri»; boshqa yil boʻlsa yili bilan. */
export function sinceText(ymd: string, today: string): string {
  const withYear = ymd.slice(0, 4) !== today.slice(0, 4);
  const date = formatDate(atTashkent(ymd, '12:00'), { withYear });
  return t.studentHome.since.replace('{date}', withYear ? `${date}-yil` : date);
}

/** Guruh doirasidagi belgi: «9-A matematika» → «9A», «Ingliz tili» → bosh harflar (`undefined`). */
export function groupMark(name: string): string | undefined {
  const first = name.trim().split(/\s+/)[0] ?? '';
  if (!/\d/.test(first)) return undefined;
  return first
    .replace(/[^\p{L}\p{N}]/gu, '')
    .slice(0, 3)
    .toLocaleUpperCase('uz');
}

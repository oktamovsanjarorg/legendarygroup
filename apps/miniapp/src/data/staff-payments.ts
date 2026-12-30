import type {
  DiscountListResponse,
  DiscountPreview,
  Invoice,
  InvoiceWithLines,
  PaymentDetail,
  PaymentHistory,
  PaymentHistoryQueryInput,
  PaymentMethod,
  PaymentView,
  StudentLedgerSummary,
  UnpaidList,
} from '@lg/contracts';
import { keepPreviousData, useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { useApi } from './deps.js';
import type { StaffCall } from './staff-call.js';

const KEY = ['staff', 'payments'] as const;

/** Oyning oxirgi kuni (`YYYY-MM` → `YYYY-MM-DD`). */
export const monthEnd = (period: string): string =>
  new Date(Date.UTC(Number(period.slice(0, 4)), Number(period.slice(5, 7)), 0))
    .toISOString()
    .slice(0, 10);

export interface PaymentSort {
  key: NonNullable<PaymentHistoryQueryInput['sort']>;
  dir: 'asc' | 'desc';
}
/** Eng yangisi birinchi — server sukuti. */
export const NEWEST: PaymentSort = { key: 'date', dir: 'desc' };

/** MS-24 markaz to'lovlari — oy bo'yicha. */
export function usePaymentHistory(
  period: string,
  method: PaymentMethod | null,
  view: 'paid' | 'cancelled',
  sort: PaymentSort = NEWEST,
) {
  const api = useApi();
  return useInfiniteQuery({
    queryKey: [...KEY, 'history', period, method, view, sort.key, sort.dir],
    initialPageParam: '',
    queryFn: ({ pageParam }) => {
      const q = new URLSearchParams({ from: `${period}-01`, to: monthEnd(period) });
      q.set('view', view);
      if (method) q.set('method', method);
      if (sort.key !== NEWEST.key || sort.dir !== NEWEST.dir) {
        q.set('sort', sort.key);
        q.set('dir', sort.dir);
      }
      if (pageParam) q.set('cursor', pageParam);
      return api.request<PaymentHistory>(`/billing/payments/history?${q.toString()}`);
    },
    getNextPageParam: (last) => last.nextCursor ?? undefined,
    select: (d) => ({
      items: d.pages.flatMap((p) => p.items),
      total: BigInt(d.pages[0]?.total ?? '0'),
      counts: d.pages[0]?.counts ?? { paid: 0, cancelled: 0 },
      byMethod: d.pages[0]?.byMethod,
    }),
    placeholderData: keepPreviousData,
  });
}

/** MS-24: shu oy toʻlamagan/qisman toʻlagan oʻquvchilar. */
export function useUnpaid(period: string) {
  const api = useApi();
  return useQuery({
    queryKey: [...KEY, 'unpaid', period],
    queryFn: () => api.request<UnpaidList>(`/billing/payments/unpaid?period=${period}`),
    select: (d) => ({ items: d.items, total: BigInt(d.total) }),
    placeholderData: keepPreviousData,
  });
}

export function usePaymentView(id: string) {
  const api = useApi();
  return useQuery({
    queryKey: [...KEY, 'view', id],
    queryFn: () => api.request<PaymentView>(`/billing/payments/${id}/view`),
  });
}

export interface StudentFinance {
  summary: StudentLedgerSummary;
  invoices: Invoice[];
  payments: PaymentDetail[];
}

export function useStudentFinance(studentId: string) {
  const api = useApi();
  return useQuery({
    queryKey: [...KEY, 'student', studentId],
    queryFn: async (): Promise<StudentFinance> => {
      const [summary, invoices, payments] = await Promise.all([
        api.request<StudentLedgerSummary>(`/billing/ledger/${studentId}/summary`),
        api.request<Invoice[]>(`/billing/invoices?studentId=${studentId}&limit=100`),
        api.request<PaymentDetail[]>(`/billing/payments?studentId=${studentId}&limit=100`),
      ]);
      const byPeriod = [...invoices].sort((a, b) => b.period.localeCompare(a.period));
      return { summary, invoices: byPeriod, payments };
    },
  });
}

/** Chegirma saqlansa qancha boʻlishi — serverdagi haqiqiy hisob. */
export function useDiscountPreview(enrollmentId: string, percent: number, enabled = true) {
  const api = useApi();
  return useQuery({
    queryKey: [...KEY, 'discount-preview', enrollmentId, percent],
    queryFn: () =>
      api.request<DiscountPreview>(
        `/billing/discounts/preview?enrollmentId=${enrollmentId}&percent=${percent}`,
      ),
    enabled,
  });
}

export function useInvoice(id: string) {
  const api = useApi();
  return useQuery({
    queryKey: [...KEY, 'invoice', id],
    queryFn: () => api.request<InvoiceWithLines>(`/billing/invoices/${id}`),
  });
}

export function useDiscounts(enabled = true) {
  const api = useApi();
  return useQuery({
    queryKey: [...KEY, 'discounts'],
    queryFn: () => api.request<DiscountListResponse>('/billing/discounts'),
    enabled,
  });
}

/** Bekor qilish: bevosita (BR-16) yoki Director'ga so'rov (T-119). */
export const reverseCall = (id: string, reason: string, direct: boolean): StaffCall =>
  direct
    ? { path: `/billing/payments/${id}/reverse`, body: { reason } }
    : {
        path: '/approvals',
        body: { type: 'reversal', payload: { paymentId: id, reason }, reason },
      };

export interface RefundInput {
  studentId: string;
  amount: string;
  method: PaymentMethod;
  reason: string;
}

/** BR-17: qaytarish — Director bevosita, Admin so'rov bilan. */
export const refundCall = (
  payload: RefundInput,
  direct: boolean,
  idempotencyKey: string,
): StaffCall =>
  direct
    ? { path: '/billing/payments/refund', body: payload, idempotencyKey }
    : {
        path: '/approvals',
        body: { type: 'refund', payload, reason: payload.reason },
        idempotencyKey,
      };

/** BR-18: limit ichida — darhol, yuqori — so'rov. */
export const discountCall = (
  payload: { enrollmentId: string; percent: number; reason: string },
  direct: boolean,
): StaffCall => {
  const { enrollmentId, percent, reason } = payload;
  return direct
    ? {
        path: `/billing/enrollments/${enrollmentId}/discount`,
        method: 'PATCH',
        body: { percent, reason },
      }
    : { path: '/approvals', body: { type: 'discount', payload, reason } };
};

/** Foiz: 0–100 butun; aks holda `null`. */
export const parsePercent = (text: string): number | null =>
  /^\d{1,3}$/.test(text.trim()) && Number(text) <= 100 ? Number(text) : null;

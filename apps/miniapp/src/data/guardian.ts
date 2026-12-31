import type {
  PublicReceipt,
  Invoice,
  InvoiceWithLines,
  LessonDto,
  PaymentDetail,
  StudentLedgerSummary,
  StudentListRow,
  StudentProgressResponse,
} from '@lg/contracts';
import type { ApiClient } from '@lg/ui-core';
import { formatPeriod } from '@lg/i18n';
import { useMutation, useQuery } from '@tanstack/react-query';
import type { Receipt } from '../screens/guardian/receipt.js';
import { useApi, useClock } from './deps.js';
import {
  type AttendanceRow,
  invoiceRows,
  METHOD,
  paidAmount,
  receiptOf,
  paymentRows,
} from './guardian-map.js';
import { childSummary, lessonsUntil, owedOf } from './child-home.js';
import { childResults, type GuardianGradesHistory } from './results-map.js';
import { monthStart } from './student-map.js';
import { addDays } from './time.js';
import { useMe } from '../session/session.js';

/** Ota-ona ekranlari (T-116). Scope serverda: faqat o'z farzandlari (02 §3, 404). */
export function useChildren() {
  const api = useApi();
  return useQuery({
    queryKey: ['guardian', 'children'],
    queryFn: async () => {
      return (await api.request<{ items: StudentListRow[] }>('/students?limit=100')).items.filter(
        (s) => s.archivedAt === null,
      );
    },
  });
}

const NO_BILLING: [StudentLedgerSummary | null, Invoice[]] = [null, []];

const billing = (api: ApiClient, id: string) =>
  Promise.all([
    api.request<StudentLedgerSummary>(`/billing/ledger/${id}/summary`),
    api.request<Invoice[]>(`/billing/invoices?studentId=${id}`),
  ]);

/** MG-01 bosh sahifa: har farzand — bugun, keyingi dars, qarz. */
export function useChildSummaries(children: readonly StudentListRow[] | undefined) {
  const api = useApi();
  // Moliyani koʻra olmaydigan xodim (ustoz) ota-ona panelida — qarz soʻralmaydi va koʻrinmaydi.
  const money = useMe().permissions.includes('billing.view');
  const clock = useClock();
  const today = clock.today();
  return useQuery({
    queryKey: ['guardian', 'summaries', today, money, children?.map((c) => c.id)],
    enabled: children !== undefined,
    queryFn: () =>
      Promise.all(
        (children ?? []).map(async (c) => {
          const [lessons, attendance, [ledger, invoices]] = await Promise.all([
            api.request<LessonDto[]>(
              `/students/${c.id}/lessons?from=${today}&to=${lessonsUntil(today)}`,
            ),
            api.request<AttendanceRow[]>(
              `/attendance/history?studentId=${c.id}&from=${today}&to=${today}`,
            ),
            money ? billing(api, c.id) : NO_BILLING,
          ]);
          return childSummary({
            child: c,
            now: clock.now(),
            lessons,
            attendance,
            ledger,
            invoices,
          });
        }),
      ),
  });
}

/** MG-05 to'lovlar: qarz, hisoblar (to'langan qism bilan), to'lovlar tarixi. */
export function useChildPayments(studentId: string | undefined) {
  const api = useApi();
  const today = useClock().today();
  return useQuery({
    queryKey: ['guardian', 'payments', studentId],
    enabled: studentId !== undefined,
    queryFn: async () => {
      const id = studentId ?? '';
      const [[ledger, invoices], payments] = await Promise.all([
        billing(api, id),
        api.request<PaymentDetail[]>(`/billing/payments?studentId=${id}`),
      ]);
      // Toʻlov qaysi oyni yopganini bilish uchun — hisob qatorlari (bir farzandda oyiga bitta).
      const details = await Promise.all(
        invoices
          .filter((i) => i.status === 'paid' || i.status === 'partially_paid')
          .map((i) => api.request<InvoiceWithLines>(`/billing/invoices/${i.id}`)),
      );
      const detail = new Map(details.map((d) => [d.id, d]));
      return {
        debt: -BigInt(ledger.balance),
        owed: owedOf(invoices),
        invoices: invoiceRows(
          invoices,
          (i) => paidAmount(i, detail.get(i.id), payments),
          today,
          (i) => receiptOf(detail.get(i.id), payments),
        ),
        payments: paymentRows(payments),
      };
    },
  });
}

/** MG-01/02 natijalar: davomat, baholar, testlar, izohlar (faqat ota-onaga). */
export function useChildResults(studentId: string | undefined) {
  const api = useApi();
  const today = useClock().today();
  return useQuery({
    queryKey: ['guardian', 'results', studentId, today],
    enabled: studentId !== undefined,
    queryFn: async () => {
      const id = studentId ?? '';
      const from = monthStart(addDays(today, -62));
      const [history, progress] = await Promise.all([
        api.request<GuardianGradesHistory>(
          `/grades/history?studentId=${id}&from=${from}&to=${today}`,
        ),
        // Guruhga yozilmagan bo'lsa server 404 beradi — natijalar baribir ko'rsatiladi.
        api.request<StudentProgressResponse>(`/grades/students/${id}/progress`).catch(() => null),
      ]);
      return childResults({ history, progress });
    },
  });
}

/** MG-05a: chek rekvizitlari (scope — API: faqat o'z farzandi). */
export function useReceipt(number: string) {
  const api = useApi();
  return useQuery({
    queryKey: ['guardian', 'receipt', number],
    queryFn: async (): Promise<Receipt> => {
      const r = await api.request<PublicReceipt>(`/billing/receipts/${encodeURIComponent(number)}`);
      return {
        number: r.number,
        amount: BigInt(r.amount),
        date: new Date(r.paidAt),
        method: METHOD[r.method],
        cancelled: r.isCancelled,
        cancelReason: r.cancelReason,
        months: r.periods.map(formatPeriod).join('; '),
      };
    },
  });
}

/** Chek PDF — bot chatiga (ADR 0008 §5; Telegram WebView'da blob yuklab olish ishonchsiz). */
export function useReceiptPdf() {
  const api = useApi();
  return useMutation({
    mutationFn: (number: string) =>
      api.request<{ status: 'queued' }>(`/billing/receipts/${encodeURIComponent(number)}/send`, {
        method: 'POST',
        body: {},
      }),
  });
}

import type { PaymentMethod, PaymentView } from '@lg/contracts';
import { miniappMessages as t } from '@lg/i18n';
import { useWide } from '@lg/ui-tg';
import { useNavigate, useParams } from '@tanstack/react-router';
import { useState } from 'react';
import { useNarrowList } from '../desk/pane.js';
import { useClock } from '../data/deps.js';
import { useReceiptPdf } from '../data/guardian.js';
import { QueryView } from '../data/query-view.js';
import { useStaffCall } from '../data/staff-call.js';
import { shiftPeriod } from '../data/staff-finance.js';
import {
  discountCall,
  NEWEST,
  type PaymentSort,
  refundCall,
  reverseCall,
  useDiscounts,
  useInvoice,
  usePaymentHistory,
  usePaymentView,
  useStudentFinance,
  useUnpaid,
} from '../data/staff-payments.js';
import { useStudentCard } from '../data/staff.js';
import type { PayTarget } from '../data/use-pay-form.js';
import { DiscountFormView, DiscountsView } from '../screens/staff/discounts.js';
import { InvoiceView, WaiveView } from '../screens/staff/invoice.js';
import { PaymentDetailView, ReverseView } from '../screens/staff/payment-detail.js';
import { PaymentsView, type PaymentTab } from '../screens/staff/payments.js';
import { RefundView } from '../screens/staff/refund.js';
import { useMe } from '../session/session.js';
import { ErrorNotice, OkNotice } from './notice.js';
import { PaySheet } from './pay-sheet.js';

const f = t.staffFinance;

/** MS-24 Toʻlovlar tarixi (T-153). */
export function StaffPaymentsPage() {
  const navigate = useNavigate();
  const canPay = useMe().permissions.includes('payment.create');
  const today = useClock().today();
  const current = today.slice(0, 7);
  const { id: openId } = useParams({ strict: false });
  const wide = useWide();
  const table = !useNarrowList() && wide;
  const [sort, setSort] = useState<PaymentSort>(NEWEST);
  const [period, setPeriod] = useState(current);
  const [method, setMethod] = useState<PaymentMethod | null>(null);
  const [tab, setTab] = useState<PaymentTab>('paid');
  const view = tab === 'cancelled' ? 'cancelled' : 'paid';
  const query = usePaymentHistory(period, method, view, sort);
  const unpaid = useUnpaid(period);
  const [target, setTarget] = useState<PayTarget | null>(null);
  return (
    <>
      <QueryView query={query}>
        {(d) => (
          <PaymentsView
            period={period}
            current={current}
            today={today}
            method={method}
            tab={tab}
            openId={openId}
            table={table}
            sort={sort}
            onSort={setSort}
            byMethod={d.byMethod}
            onNew={canPay ? () => void navigate({ to: '/staff/pay' }) : undefined}
            counts={{ ...d.counts, unpaid: unpaid.data?.items.length ?? 0 }}
            total={d.total}
            items={d.items}
            unpaid={unpaid.data?.items ?? []}
            unpaidTotal={unpaid.data?.total ?? 0n}
            hasMore={query.hasNextPage}
            loadingMore={query.isFetchingNextPage}
            onStep={(s) => setPeriod((x) => shiftPeriod(x, s))}
            onMethod={setMethod}
            onTab={setTab}
            onOpen={(id) => void navigate({ to: '/staff/payments/$id', params: { id } })}
            onPay={canPay ? (who) => setTarget({ ...who, period }) : undefined}
            onMore={() => void query.fetchNextPage()}
          />
        )}
      </QueryView>
      <PaySheet target={target} onClose={() => setTarget(null)} />
    </>
  );
}

/** MS-24a Toʻlov tafsiloti. */
export function StaffPaymentPage() {
  const { id } = useParams({ from: '/staff/payments/$id' });
  const navigate = useNavigate();
  const { permissions } = useMe();
  const pdf = useReceiptPdf();
  const today = useClock().today();
  // Bugungi emas — Adminda soʻrov yoʻli (02 §5); soʻrov `payment.create` bilan yuboriladi.
  const canAsk = permissions.includes('payment.reverse') && permissions.includes('payment.create');
  return (
    <QueryView query={usePaymentView(id)}>
      {(v) => (
        <>
          <ErrorNotice error={pdf.error} />
          <OkNotice text={pdf.isSuccess ? t.receiptSent : null} />
          <PaymentDetailView
            v={v}
            today={today}
            sending={pdf.isPending}
            onStudent={() =>
              void navigate({ to: '/staff/student/$id', params: { id: v.studentId } })
            }
            onReceipt={() => v.receiptNumber && pdf.mutate(v.receiptNumber)}
            onReverse={
              v.kind === 'payment' && !v.reversed && (v.canReverseNow || canAsk)
                ? () => void navigate({ to: '/staff/payments/$id/reverse', params: { id } })
                : undefined
            }
          />
        </>
      )}
    </QueryView>
  );
}

function ReverseForm({ v }: { v: PaymentView }) {
  const navigate = useNavigate();
  const call = useStaffCall();
  const [sent, setSent] = useState(false);
  const summary = useStudentFinance(v.studentId).data?.summary;
  const back = () =>
    void navigate({ to: '/staff/payments/$id', params: { id: v.id }, replace: true });
  if (sent) return <OkNotice text={t.staffPayments.requestSent} />;
  return (
    <>
      <ErrorNotice error={call.error} />
      <ReverseView
        v={v}
        balance={
          summary && { debt: BigInt(summary.totalDebt), advance: BigInt(summary.totalAdvance) }
        }
        saving={call.isPending}
        onSave={(reason) =>
          call.mutate(reverseCall(v.id, reason, v.canReverseNow), {
            onSuccess: () => (v.canReverseNow ? back() : setSent(true)),
          })
        }
      />
    </>
  );
}

export function StaffReversePage() {
  const { id } = useParams({ from: '/staff/payments/$id/reverse' });
  return <QueryView query={usePaymentView(id)}>{(v) => <ReverseForm v={v} />}</QueryView>;
}

export function StaffInvoicePage() {
  const { id, invoiceId } = useParams({ from: '/staff/student/$id/invoice/$invoiceId' });
  const navigate = useNavigate();
  const { permissions } = useMe();
  const today = useClock().today();
  const student = useStudentCard(id).data?.student.fullName ?? '';
  return (
    <QueryView query={useInvoice(invoiceId)}>
      {(invoice) => (
        <InvoiceView
          student={student}
          today={today}
          invoice={invoice}
          onPay={
            permissions.includes('payment.create')
              ? () => void navigate({ to: '/staff/student/$id/pay', params: { id } })
              : undefined
          }
          onWaive={
            permissions.includes('penalty.waive')
              ? (lineId) =>
                  void navigate({
                    to: '/staff/student/$id/invoice/$invoiceId/waive/$lineId',
                    params: { id, invoiceId, lineId },
                  })
              : undefined
          }
        />
      )}
    </QueryView>
  );
}

export function StaffWaivePage() {
  const params = useParams({ from: '/staff/student/$id/invoice/$invoiceId/waive/$lineId' });
  const navigate = useNavigate();
  const call = useStaffCall();
  const student = useStudentCard(params.id).data?.student.fullName ?? '';
  const path = `/billing/invoices/${params.invoiceId}/lines/${params.lineId}/waive`;
  const back = () =>
    void navigate({ to: '/staff/student/$id/invoice/$invoiceId', params, replace: true });
  return (
    <QueryView query={useInvoice(params.invoiceId)}>
      {(invoice) => (
        <>
          <ErrorNotice error={call.error} />
          <WaiveView
            student={student}
            invoice={invoice}
            lineId={params.lineId}
            saving={call.isPending}
            onSave={(reason) => call.mutate({ path, body: { reason } }, { onSuccess: back })}
          />
        </>
      )}
    </QueryView>
  );
}

export function StaffRefundPage() {
  const { id } = useParams({ from: '/staff/student/$id/refund' });
  const navigate = useNavigate();
  const direct = useMe().permissions.includes('payment.refund');
  const card = useStudentCard(id);
  const call = useStaffCall();
  const [key] = useState(() => crypto.randomUUID());
  const back = () =>
    void navigate({ to: '/staff/student/$id/finance', params: { id }, replace: true });
  if (call.isSuccess && !direct) return <OkNotice text={f.requestSent} />;
  return (
    <QueryView query={useStudentFinance(id)}>
      {(d) => (
        <>
          <ErrorNotice error={call.error} />
          <RefundView
            student={card.data?.student.fullName ?? ''}
            advance={BigInt(d.summary.totalAdvance)}
            direct={direct}
            saving={call.isPending}
            onSave={({ amount, method, reason }) =>
              call.mutate(
                refundCall({ studentId: id, amount: String(amount), method, reason }, direct, key),
                { onSuccess: () => (direct ? back() : undefined) },
              )
            }
          />
        </>
      )}
    </QueryView>
  );
}

/** MS-17 Chegirmalar (T-141). */
export function StaffDiscountsPage() {
  const navigate = useNavigate();
  return (
    <QueryView query={useDiscounts()}>
      {(d) => (
        <DiscountsView
          items={d.items}
          onOpen={(x) =>
            void navigate({
              to: '/staff/student/$id/discount/$enrollmentId',
              params: { id: x.studentId, enrollmentId: x.enrollmentId },
            })
          }
        />
      )}
    </QueryView>
  );
}

export function StaffDiscountPage() {
  const { id, enrollmentId } = useParams({ from: '/staff/student/$id/discount/$enrollmentId' });
  const navigate = useNavigate();
  const me = useMe();
  const card = useStudentCard(id);
  const call = useStaffCall();
  const [sent, setSent] = useState(false);
  const back = () =>
    void navigate({
      to: '/staff/student/$id/enrollment/$enrollmentId',
      params: { id, enrollmentId },
      replace: true,
    });
  const e = card.data?.enrollments.find((x) => x.id === enrollmentId);
  if (sent) return <OkNotice text={t.staffDiscounts.requestSent} />;
  return (
    <QueryView query={useDiscounts()}>
      {(d) =>
        e ? (
          <>
            <ErrorNotice error={call.error} />
            <DiscountFormView
              student={card.data?.student.fullName ?? ''}
              group={e.group.name}
              initial={e.discountPercent ?? 0}
              limit={me.activeRole === 'director' ? null : d.adminLimitPercent}
              saving={call.isPending}
              onSave={({ direct, ...v }) =>
                call.mutate(discountCall({ enrollmentId, ...v }, direct), {
                  onSuccess: () => (direct ? back() : setSent(true)),
                })
              }
            />
          </>
        ) : (
          <ErrorNotice error={card.error} />
        )
      }
    </QueryView>
  );
}

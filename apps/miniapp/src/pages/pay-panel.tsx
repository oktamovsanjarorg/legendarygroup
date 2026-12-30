import type { CreatePaymentInput, PaymentDetail } from '@lg/contracts';
import { miniappMessages as t } from '@lg/i18n';
import { ErrorState, LoadingState, useBackButton, useHaptic } from '@lg/ui-tg';
import { errorText } from '@lg/ui-core';
import { useNavigate } from '@tanstack/react-router';
import { useRef, useState } from 'react';
import { useClock } from '../data/deps.js';
import { useReceiptPdf } from '../data/guardian.js';
import { usePayMethod } from '../data/pay-method.js';
import { isKeyConflict, isLostAnswer } from '../data/pay-key.js';
import { shiftPeriod } from '../data/staff-finance.js';
import { useCreatePayment } from '../data/staff-pay.js';
import { useStudentFinance } from '../data/staff-payments.js';
import { atTashkent } from '../data/time.js';
import { type PayTarget, usePayAmount, usePayStudent } from '../data/use-pay-form.js';
import { PaidDayView } from '../screens/staff/pay-dates.js';
import { PaidStudentView } from '../screens/staff/paid-student.js';
import { PAY_METHODS, PayDoneView, PayView } from '../screens/staff/pay.js';
import { coverText } from '../screens/staff/payments.js';
import { ErrorNotice, OkNotice, WarnNotice } from './notice.js';
import { StartDay } from './start-day.js';

type Step = { at: 'main' } | { at: 'day' } | { at: 'start'; id: string };
const MAIN: Step = { at: 'main' };

/** Oʻtgan kun — Toshkent boʻyicha tush payti: qaysi mintaqada koʻrilsa ham shu kun chiqadi. */
const paidAtOf = (day: string, today: string) =>
  day === today ? {} : { paidAt: atTashkent(day, '12:00').toISOString() };

function Done(p: { payment: PaymentDetail; receipt: string; name: string; onFinish: () => void }) {
  const pdf = useReceiptPdf();
  return (
    <>
      <PayDoneView
        title={p.name}
        receipt={p.receipt}
        cover={coverText(p.payment)}
        notified={p.payment.guardiansNotified}
        toStudent={p.payment.studentNotified}
        onReceipt={() => pdf.mutate(p.receipt)}
        onFinish={p.onFinish}
      />
      <ErrorNotice error={pdf.error} />
      <OkNotice text={pdf.isSuccess ? t.receiptSent : null} />
    </>
  );
}

function PayError({ failed, error }: { failed: unknown; error: unknown }) {
  if (isKeyConflict(failed)) return <WarnNotice text={t.payPanel.maybeSaved} />;
  if (isLostAnswer(failed)) return <WarnNotice text={t.payPanel.lostAnswer} />;
  return <ErrorNotice error={failed ?? error} />;
}

function PaidStudent(p: {
  target: PayTarget;
  who: ReturnType<typeof usePayStudent>;
  preview: Parameters<typeof PaidStudentView>[0]['preview'];
  onStart: ((id: string) => void) | undefined;
  onPrepay: () => void;
}) {
  const navigate = useNavigate();
  const finance = useStudentFinance(p.target.id);
  const payments = finance.data?.payments.filter((x) => !x.cancelled && BigInt(x.amount) > 0n);
  return (
    <>
      <PaidStudentView
        student={{ name: p.target.name, group: p.who.group }}
        today={useClock().today()}
        preview={p.preview}
        starts={p.who.starts}
        payments={payments ?? null}
        onStart={p.onStart}
        onOpen={(id) => void navigate({ to: '/staff/payments/$id', params: { id } })}
        onPrepay={p.onPrepay}
      />
      <ErrorNotice error={finance.error} />
    </>
  );
}

/** Saqlash: ikki marta bosilsa ham bitta soʻrov ketadi; saqlangach usul eslab qolinadi. */
function useTakePayment(remember: (m: CreatePaymentInput['method']) => void) {
  const create = useCreatePayment();
  const haptic = useHaptic();
  const sending = useRef(false);
  const take = (body: CreatePaymentInput, sum: { reset: () => void; hold: () => void }) => {
    if (sending.current) return;
    sending.current = true;
    create.mutate(body, {
      onSuccess: () => {
        haptic.success();
        remember(body.method);
      },
      onError: (error) => {
        haptic.error();
        if (isKeyConflict(error)) sum.reset();
        else if (isLostAnswer(error)) sum.hold();
      },
      onSettled: () => (sending.current = false),
    });
  };
  return { create, take };
}

/** Oynaning umumiy holati: qadam, kun, usul, summa. */
function usePayPanel(target: PayTarget) {
  const today = useClock().today();
  const [step, setStep] = useState<Step>(MAIN);
  const [view, setView] = useState(target.view ?? 'pay');
  const [day, setDay] = useState(today);
  const [fixed, setFixed] = useState<ReadonlySet<string>>(new Set());
  const [method, setMethod, remember] = usePayMethod(PAY_METHODS, 'cash');
  const who = usePayStudent(target, fixed);
  const sum = usePayAmount(target, view === 'ahead', who.billingPending);
  const { create, take } = useTakePayment(remember);
  const toMain = () => setStep(MAIN);
  useBackButton(step.at === 'main' ? null : toMain);
  const save = () => {
    if (sum.amount === null) return;
    const amount = sum.amount.toString();
    take({ studentId: target.id, amount, method, ...paidAtOf(day, today) }, sum);
  };
  return {
    ...{ target, today, step, setStep, toMain, view, setView, day, setDay },
    ...{ method, setMethod, who, sum, create, save },
    /** Sana tuzatildi: summa yangi qarzdan, qatorda «Yangilandi». */
    corrected: (id: string) => {
      setFixed((s) => new Set(s).add(id));
      sum.reset();
      toMain();
    },
  };
}
type Panel = ReturnType<typeof usePayPanel>;

/** Kun tanlash qadamlari; bosh sahifada — `null`. */
function PayStep({ s }: { s: Panel }) {
  const { step, today, target, who } = s;
  const e = step.at === 'start' ? who.all.find((x) => x.id === step.id) : undefined;
  if (e)
    return (
      <StartDay
        e={e}
        name={target.name}
        all={who.all}
        showGroup={who.starts.length > 1}
        onSaved={() => s.corrected(e.id)}
      />
    );
  return (
    <PaidDayView
      name={target.name}
      value={s.day}
      min={`${shiftPeriod(today.slice(0, 7), -1)}-01`}
      today={today}
      onPick={(d) => {
        s.setDay(d);
        s.toMain();
      }}
    />
  );
}

function PayMain({ s }: { s: Panel }) {
  const { target, who, sum } = s;
  const preview = sum.base.data;
  if (!preview)
    return sum.base.error ? (
      <ErrorState message={errorText(sum.base.error)} onRetry={() => void sum.base.refetch()} />
    ) : (
      <LoadingState rows={5} />
    );
  const onStart = who.canFix ? (id: string) => s.setStep({ at: 'start', id }) : undefined;
  if (s.view === 'paid')
    return (
      <PaidStudent
        target={target}
        who={who}
        preview={preview}
        onStart={onStart}
        onPrepay={() => s.setView('ahead')}
      />
    );
  return (
    <PayView
      student={{ name: target.name, group: who.group }}
      today={s.today}
      preview={{ ...preview, until: sum.until }}
      amount={sum.amount}
      typed={sum.typed}
      method={s.method}
      day={s.day}
      starts={who.starts}
      saving={s.create.isPending}
      stale={sum.stale}
      billingPending={who.billingPending}
      checking={sum.checking}
      notice={<PayError failed={s.create.error} error={sum.error} />}
      onAmount={sum.set}
      onMethod={s.setMethod}
      onDay={() => s.setStep({ at: 'day' })}
      onStart={onStart}
      onSave={s.save}
    />
  );
}

/**
 * Bitta toʻlov oynasi hamma joyda (T-560): Toʻlovlar, Qarzdorlar, Moliya, Toʻlovlar tarixi va
 * oʻquvchi kartasi. `onClose` — oyna yopilishi yoki sahifadan qaytish.
 */
export function PayPanel({ target, onClose }: { target: PayTarget; onClose: () => void }) {
  const s = usePayPanel(target);
  const paid = s.create.data;
  if (paid?.receiptNumber)
    return (
      <Done payment={paid} receipt={paid.receiptNumber} name={target.name} onFinish={onClose} />
    );
  return s.step.at === 'main' ? <PayMain s={s} /> : <PayStep s={s} />;
}

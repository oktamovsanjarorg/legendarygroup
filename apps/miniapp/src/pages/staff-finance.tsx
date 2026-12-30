import type { DebtorItem, ExpenseItem } from '@lg/contracts';
import { miniappMessages as t } from '@lg/i18n';
import { ForbiddenState, type QuickAction, useHaptic } from '@lg/ui-tg';
import { useNavigate, useParams, useRouter } from '@tanstack/react-router';
import { useState } from 'react';
import { useAssistantDraft } from '../data/assistant.js';
import { startDateText } from '../screens/staff/start-date-row.js';
import { useClock } from '../data/deps.js';
import { QueryView } from '../data/query-view.js';
import {
  emptyExpense,
  expenseForm,
  expenseRequest,
  shiftPeriod,
  useDeleteExpense,
  useExpense,
  useExpenses,
  usePnl,
  useSaveExpense,
} from '../data/staff-finance.js';
import { ALL_DEBTORS, useDebtors } from '../data/staff-debtors.js';
import { type StaffMenuItem, staffMenuFor } from '../data/staff-menu.js';
import type { PayTarget } from '../data/use-pay-form.js';
import { ExpenseView } from '../screens/staff/expense.js';
import { DebtHero, FinanceView, MoneyDebtors, MoneyHomeView } from '../screens/staff/finance.js';
import { MenuRows, quickActions } from '../screens/staff/more.js';
import { useOpenFile } from '../data/open-file.js';
import { useMe } from '../session/session.js';
import { DraftNotice, ErrorNotice } from './notice.js';
import { PaySheet } from './pay-sheet.js';
import { useFilePicker } from './use-file-picker.js';

/** Administratorda pastda boshqa boʻlim yoʻq — koʻproq qarzdor koʻrinadi (T-582). */
const SHOWN = { short: 3, long: 6 };

/** Koʻk karta: roʻyxat bilan bitta soʻrov (keshdan). */
function DebtorsHero() {
  const navigate = useNavigate();
  const { data } = useDebtors(ALL_DEBTORS);
  if (!data) return null;
  return (
    <DebtHero
      total={data.total}
      count={data.count}
      onAll={() => void navigate({ to: '/staff/debtors' })}
    />
  );
}

/** Birinchi qarzdorlar va toʻlov oynasi (T-561): oʻsha oyna, oʻsha takrorlanmaslik himoyasi. */
function Debtors({ home = false }: { home?: boolean }) {
  const navigate = useNavigate();
  const canPay = useMe().permissions.includes('payment.create');
  const [target, setTarget] = useState<PayTarget | null>(null);
  const query = useDebtors(ALL_DEBTORS);
  const pay = (d: DebtorItem) => setTarget({ id: d.id, name: d.name });
  const card = (d: DebtorItem) => void navigate({ to: '/staff/student/$id', params: { id: d.id } });
  return (
    <>
      <ErrorNotice error={query.error} />
      {query.data && (
        <MoneyDebtors
          items={query.data.items}
          total={query.data.total}
          count={query.data.count}
          limit={home ? SHOWN.long : SHOWN.short}
          inHero={home}
          onAll={() => void navigate({ to: '/staff/debtors' })}
          onOpen={canPay ? pay : card}
          onPay={canPay ? pay : undefined}
        />
      )}
      <PaySheet target={target} onClose={() => setTarget(null)} />
    </>
  );
}

/** «Moliya» tabi (T-545): foyda — `finance.view` bilan, pul ishlari — har birining oʻz ruxsati bilan. */
export function StaffFinancePage() {
  const { permissions } = useMe();
  const navigate = useNavigate();
  const items = staffMenuFor(permissions).money;
  const open = (i: StaffMenuItem) => void navigate({ to: i.to });
  const has = (key: StaffMenuItem['key']) => items.some((i) => i.key === key);
  // Qarzdorlar va xarajat — tugma emas, shu sahifadagi boʻlimlar
  const links = quickActions(
    items.filter((i) => i.key !== 'addExpense' && i.key !== 'debtors'),
    open,
  );
  if (permissions.includes('finance.view'))
    return <PnlPage links={links} debtors={has('debtors')} payroll={has('payroll')} />;
  if (items.length === 0) return <ForbiddenState onHome={() => void navigate({ to: '/' })} />;
  const expense = items.filter((i) => i.key === 'addExpense');
  return (
    <MoneyHomeView
      hero={has('debtors') && <DebtorsHero />}
      links={links}
      debtors={has('debtors') && <Debtors home />}
    >
      {expense.length > 0 && <MenuRows items={expense} onOpen={open} />}
    </MoneyHomeView>
  );
}

/** MS-27 Moliya (T-143, T-156): `finance.view`; xarajatlar ro'yxati — `expense.manage`. */
function PnlPage(p: { links: QuickAction[]; debtors: boolean; payroll: boolean }) {
  const navigate = useNavigate();
  const canExpense = useMe().permissions.includes('expense.manage');
  const today = useClock().today();
  const current = today.slice(0, 7);
  const [period, setPeriod] = useState(current);
  const pnl = usePnl(period);
  const expenses = useExpenses(period, canExpense);
  return (
    <>
      <ErrorNotice error={expenses.error} />
      <QueryView query={pnl}>
        {(d) => (
          <FinanceView
            pnl={d}
            period={period}
            today={today}
            links={p.links}
            // Qarz — bugungi holat: oʻtgan oy ostida koʻrsatilsa, oʻsha oyniki deb oʻqiladi
            debtors={p.debtors && period === current && <Debtors />}
            expenses={canExpense ? (expenses.data ?? []) : null}
            onPeriod={(step) => setPeriod(shiftPeriod(period, step))}
            onAdd={() => void navigate({ to: '/staff/expenses/new' })}
            onExpense={(e) => void navigate({ to: '/staff/expenses/$id', params: { id: e.id } })}
            onPayroll={
              p.payroll
                ? () => void navigate({ to: '/staff/payroll/run/$period', params: { period } })
                : undefined
            }
            onMore={expenses.hasNextPage ? () => void expenses.fetchNextPage() : undefined}
          />
        )}
      </QueryView>
    </>
  );
}

/** Saqlangach — kelgan ekranga (Yana yoki Moliya). */
function useDone() {
  const haptic = useHaptic();
  const router = useRouter();
  const navigate = useNavigate();
  return {
    onSuccess: () => {
      haptic.success();
      if (router.history.canGoBack()) router.history.back();
      else void navigate({ to: '/staff/more' });
    },
    onError: () => haptic.error(),
  };
}

/** MS-18 Yangi xarajat (T-142). */
export function StaffExpenseNewPage() {
  const today = useClock().today();
  const draft = useAssistantDraft('addExpense');
  const [form, setForm] = useState(() => {
    const f = emptyExpense(today);
    return {
      ...f,
      amount: draft?.amount ? BigInt(draft.amount) : f.amount,
      category: draft?.category ?? f.category,
      note: draft?.note ?? f.note,
    };
  });
  const save = useSaveExpense();
  const file = useFilePicker('expense_receipt');
  const done = useDone();
  return (
    <>
      <DraftNotice on={!!draft} text={t.assistant.draftNote} />
      <ErrorNotice error={save.error} />
      {file.input}
      <ExpenseView
        title={t.fin.addTitle}
        today={today}
        form={form}
        saving={save.isPending}
        file={file.state}
        onPickFile={file.open}
        onForm={setForm}
        onSave={() => {
          const body = expenseRequest(form, file.fileId);
          if (body) save.mutate(body, done);
        }}
      />
    </>
  );
}

function ExpenseEdit({ item }: { item: ExpenseItem }) {
  const { fileId } = item;
  const today = useClock().today();
  const [form, setForm] = useState(() => expenseForm(item));
  const save = useSaveExpense(item.id);
  const file = useFilePicker('expense_receipt');
  const openFile = useOpenFile();
  const del = useDeleteExpense(item.id);
  const done = useDone();
  return (
    <>
      <ErrorNotice error={save.error ?? del.error ?? openFile.error} />
      {file.input}
      <ExpenseView
        title={t.fin.editTitle}
        subtitle={`${t.fin.categories[item.category]} · ${startDateText(item.date, today)}`}
        today={today}
        form={form}
        saving={save.isPending || del.isPending}
        file={file.state}
        onPickFile={file.open}
        onForm={setForm}
        onSave={() => {
          const body = expenseRequest(form, file.fileId);
          if (body) save.mutate(body, done);
        }}
        onOpenFile={fileId ? () => openFile.mutate(fileId) : undefined}
        onDelete={() => del.mutate(undefined, done)}
      />
    </>
  );
}

export function StaffExpensePage() {
  const { id } = useParams({ from: '/staff/expenses/$id' });
  const query = useExpense(id);
  return <QueryView query={query}>{(e) => <ExpenseEdit key={e.id} item={e} />}</QueryView>;
}

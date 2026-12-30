import { formatDateShort, formatMoney, miniappMessages as t } from '@lg/i18n';
import { ListItem, MoneyText, Section, ToneIcon, useWide } from '@lg/ui-tg';
import { Check, CircleAlert, Clock3, FileText } from 'lucide-react';
import { dayText } from '../../data/test-when.js';
import { useNarrowList } from '../../desk/pane.js';
import { PaymentsDesk } from './payments-desk.js';

export interface PaymentRow {
  id: string;
  date: Date;
  amount: bigint;
  method: keyof typeof t.payments.methods;
  receiptNo: string;
}

export interface Invoice {
  id: string;
  month: string;
  amount: bigint;
  paid: bigint;
  dueDate: Date;
  overdue: boolean;
  /** Shu oyni yopgan oxirgi toʻlov (cheki bor). */
  receipt?: PaymentRow | undefined;
}

const p = t.payments;

const dueDay = (i: Invoice) => dayText(i.dueDate.toISOString());

/** «Dekabr, 2026 · 16 kun oʻtdi» yoki «… · 10-dekabrgacha». */
export function debtNote(invoices: readonly Invoice[], now: Date): string {
  const open = invoices.filter((i) => i.paid < i.amount);
  const oldest = [...open].sort((a, b) => a.dueDate.getTime() - b.dueDate.getTime())[0];
  if (!oldest) return '';
  const days = Math.floor((now.getTime() - oldest.dueDate.getTime()) / 86_400_000) + 1;
  const when =
    oldest.overdue && days > 0
      ? p.daysLate.replace('{n}', String(days))
      : p.dueBy.replace('{day}', dueDay(oldest));
  return `${oldest.month} · ${when}`;
}

const BUTTON = 'min-h-12 shrink-0 rounded-xl px-5 text-base font-semibold';

/** Hisob holati: qarz — qizil kartada «Toʻlash» bilan; aks holda «Qarz yoʻq» yoki avans. */
function BalanceCard({ debt, note, onPay }: { debt: bigint; note: string; onPay: () => void }) {
  const owes = debt > 0n;
  return (
    <div
      className={`flex flex-wrap items-center justify-between gap-3 rounded-[18px] p-4 ${owes ? 'bg-danger-bg' : 'bg-bg'}`}
    >
      <div className="flex min-w-0 flex-col">
        {debt === 0n ? (
          <span className="text-xl font-bold text-success">{t.childHome.settled}</span>
        ) : (
          <MoneyText amount={owes ? debt : -debt} owed={owes} className="text-2xl font-bold" />
        )}
        {owes && <span className="text-sm text-danger">{note}</span>}
        {debt < 0n && <span className="text-sm text-text-muted">{t.childHome.advance}</span>}
      </div>
      <button
        type="button"
        onClick={onPay}
        className={`${BUTTON} ${owes ? 'bg-danger text-danger-bg' : 'bg-surface-alt text-link'}`}
      >
        {owes ? p.payNow : p.makePayment}
      </button>
    </div>
  );
}

const paidText = (r: PaymentRow | undefined) =>
  r ? `${p.paid} · ${dayText(r.date.toISOString())}, ${p.methods[r.method]}` : p.paid;

export function monthSubtitle(i: Invoice): string {
  if (i.paid >= i.amount) return paidText(i.receipt);
  if (i.paid > 0n) return p.partial.replace('{paid}', formatMoney(i.paid));
  return (i.overdue ? p.wasDue : p.dueBy).replace('{day}', dueDay(i));
}

const monthIcon = (i: Invoice) => {
  if (i.paid >= i.amount) return <ToneIcon icon={Check} tone="green" />;
  return i.overdue ? (
    <ToneIcon icon={CircleAlert} tone="red" />
  ) : (
    <ToneIcon icon={Clock3} tone="amber" />
  );
};

type ReceiptProps = Pick<Props, 'onReceipt' | 'openNo'>;

/** Bir oy — bir qator: toʻlanmagani summasi bilan, toʻlangani chek bilan. */
function Months({ invoices, onReceipt, openNo }: ReceiptProps & Pick<Props, 'invoices'>) {
  return (
    <Section title={p.months}>
      {invoices.length === 0 ? (
        <ListItem title={<span className="text-text-muted">{p.empty}</span>} />
      ) : (
        invoices.map((i) => {
          const r = i.receipt;
          return (
            <ListItem
              key={i.id}
              before={monthIcon(i)}
              title={i.month}
              subtitle={monthSubtitle(i)}
              after={
                i.paid < i.amount ? (
                  <MoneyText amount={i.amount - i.paid} />
                ) : (
                  r && <span className="font-semibold text-link">{p.receiptShort}</span>
                )
              }
              selected={Boolean(r) && r?.receiptNo === openNo}
              onClick={r ? () => onReceipt(r) : undefined}
            />
          );
        })
      )}
    </Section>
  );
}

/** Oyga bogʻlanmaganlari: avans, qoʻshimcha toʻlov, qaytarish — cheki yoʻqolmasin. */
function Others({ rows, onReceipt, openNo }: ReceiptProps & { rows: readonly PaymentRow[] }) {
  if (rows.length === 0) return null;
  return (
    <Section title={p.others}>
      {rows.map((r) => (
        <ListItem
          key={r.id}
          before={<FileText className="size-5" aria-hidden />}
          title={<MoneyText amount={r.amount} />}
          subtitle={
            <span className="flex flex-col">
              <span>
                {formatDateShort(r.date)} · {p.methods[r.method]}
              </span>
              {r.receiptNo && (
                <span className="tabular-nums">{p.receipt.replace('{no}', r.receiptNo)}</span>
              )}
            </span>
          }
          // Storno va qaytarishda chek yoʻq — ochiladigan narsa ham yoʻq
          chevron={Boolean(r.receiptNo)}
          selected={Boolean(r.receiptNo) && r.receiptNo === openNo}
          onClick={r.receiptNo ? () => onReceipt(r) : undefined}
        />
      ))}
    </Section>
  );
}

export interface Props {
  childName: string;
  /** BR-20: > 0 — qarz. */
  debt: bigint;
  invoices: readonly Invoice[];
  payments: readonly PaymentRow[];
  /** «Necha kun oʻtdi» shu vaqtdan. */
  now: Date;
  onPay: () => void;
  onReceipt: (p: PaymentRow) => void;
  /** Kompyuterda oʻngda ochilib turgan chek raqami. */
  openNo?: string;
}

/** MG-05 Toʻlovlar (FR-PAY-7, T-611): qarz, soʻng oylar roʻyxati; har chek ochiladi. */
export function PaymentsView(props: Props) {
  const wide = useWide();
  const narrow = useNarrowList();
  const shown = new Set(props.invoices.map((i) => i.receipt?.id));
  const others = props.payments.filter((r) => !shown.has(r.id));
  if (wide && !narrow) return <PaymentsDesk {...props} others={others} />;
  return (
    <main className="flex flex-col gap-3.5 px-3.5 pt-3 pb-6 desk:max-w-2xl">
      <header className="px-1">
        <h1 className="text-2xl font-bold text-text">{p.title}</h1>
        <p className="text-[15px] text-text-muted">{props.childName}</p>
      </header>
      <BalanceCard
        debt={props.debt}
        note={debtNote(props.invoices, props.now)}
        onPay={props.onPay}
      />
      <Months invoices={props.invoices} onReceipt={props.onReceipt} openNo={props.openNo} />
      <Others rows={others} onReceipt={props.onReceipt} openNo={props.openNo} />
    </main>
  );
}

import { formatMoney, miniappMessages as t } from '@lg/i18n';
import { KpiTile, ListItem, Section, ToneIcon } from '@lg/ui-tg';
import { Check, CircleDashed } from 'lucide-react';
import type { PaidRow } from '../../data/paid-months.js';
import { pctText } from '../../data/results-format.js';
import type { CardMonth, CardResults } from '../../data/student-card.js';

const c = t.studentHome;

export interface StudentNumbersProps {
  /** `null` — hisobni koʻrishga ruxsat yoʻq: katak chizilmaydi. */
  debt: bigint | null;
  /** T-527: birinchi hisob hali yozilmoqda — «Qarz yoʻq» deyilmaydi. */
  billingPending?: boolean;
  /** `null` — yuklanmadi; `ready: false` — hali kelmoqda. */
  results: { ready: boolean; data: CardResults | null };
  onDebt?: () => void;
  onAttendance?: () => void;
  onResults?: () => void;
}

function DebtTile(p: Pick<StudentNumbersProps, 'debt' | 'billingPending' | 'onDebt'>) {
  if (p.debt === null) return null;
  if (p.debt > 0n)
    return (
      <KpiTile
        label={c.debt}
        value={formatMoney(p.debt, { withCurrency: false })}
        tone="danger"
        filled
        onClick={p.onDebt}
      />
    );
  if (p.billingPending)
    return (
      <KpiTile
        label={t.staffProfile.billing}
        value={<span role="status">…</span>}
        onClick={p.onDebt}
      />
    );
  return <KpiTile label={c.balance} value={c.noDebt} tone="success" onClick={p.onDebt} />;
}

/** Toʻrtta katta son: qarz, davomat, oxirgi test, uyga vazifa. */
export function StudentNumbers(p: StudentNumbersProps) {
  const { ready, data } = p.results;
  const pct = (v: number | null | undefined) => (data || ready ? pctText(v ?? null) : '…');
  const came = data && data.marked > 0 ? ` · ${data.came}/${data.marked}` : '';
  return (
    <div className="grid grid-cols-2 gap-2 @xl:grid-cols-4 @xl:[column-span:all]">
      <DebtTile {...p} />
      <KpiTile
        label={`${c.attendance}${came}`}
        value={pct(data?.attendancePct)}
        onClick={p.onAttendance}
      />
      <KpiTile
        label={c.lastTest}
        value={data?.lastTest ?? (ready ? '—' : '…')}
        onClick={p.onResults}
      />
      <KpiTile label={c.homework} value={pct(data?.homeworkPct)} onClick={p.onResults} />
    </div>
  );
}

const MONTH = {
  paid: { box: 'bg-success-bg', name: 'text-success', sum: 'text-text' },
  partially_paid: { box: 'bg-warning-bg', name: 'text-warning', sum: 'text-warning' },
  open: { box: 'bg-danger-bg', name: 'text-danger', sum: 'text-danger' },
  void: { box: 'bg-surface', name: 'text-text-muted', sum: 'text-text-muted' },
} as const;

function MonthCell({ m, onOpen }: { m: CardMonth; onOpen: (invoiceId: string) => void }) {
  const look = MONTH[m.status];
  return (
    <button
      type="button"
      onClick={() => onOpen(m.invoiceId)}
      className={`flex min-h-14 min-w-0 flex-col items-center justify-center rounded-[14px] px-1 active:opacity-70 ${look.box}`}
    >
      <span className={`text-sm ${look.name}`}>{m.name}</span>
      <span className={`font-bold tabular-nums ${look.sum}`}>{m.amount}</span>
      <span className="sr-only">{c.invoiceStatus[m.status]}</span>
    </button>
  );
}

/** Oxirgi oylar (rangi va matni bilan holati) va «Noyabr toʻlangan» — cheki bilan (T-529). */
export function StudentPayments(p: {
  months: readonly CardMonth[];
  paid: PaidRow | null;
  onMonth: (invoiceId: string) => void;
  /** Cheki bor toʻlov. */
  onReceipt?: () => void;
}) {
  const { months, paid } = p;
  if (months.length === 0 && !paid) return null;
  return (
    <Section title={c.payments} note={months.length > 0 ? c.thousands : undefined}>
      {months.length > 0 && (
        <li className="grid grid-cols-3 gap-2 p-3.5">
          {months.map((m) => (
            <MonthCell key={m.invoiceId} m={m} onOpen={p.onMonth} />
          ))}
        </li>
      )}
      {paid && (
        <ListItem
          before={
            paid.tone === 'success' ? (
              <ToneIcon icon={Check} tone="green" />
            ) : (
              <ToneIcon icon={CircleDashed} tone="amber" />
            )
          }
          title={paid.title}
          subtitle={paid.state}
          after={
            p.onReceipt && <span className="text-[15px] font-semibold text-link">{c.receipt}</span>
          }
          onClick={p.onReceipt}
        />
      )}
    </Section>
  );
}

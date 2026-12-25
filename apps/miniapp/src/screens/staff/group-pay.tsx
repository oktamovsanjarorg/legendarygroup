import { formatMoney, formatMonthList, miniappMessages as t } from '@lg/i18n';
import { ActionSheet, KpiTile, ListItem, Section, Segmented, StatusChip } from '@lg/ui-tg';
import { ChevronDown, Search } from 'lucide-react';
import { useState } from 'react';
import type { GroupPay, GroupPayRow } from '../../data/group-pay.js';
import { EmptyRow } from './form-kit.js';
import { PeriodBar } from './kit.js';

const g = t.groupPay;
export const QUICK_METHODS = ['cash', 'card'] as const;
export type QuickMethod = (typeof QUICK_METHODS)[number];
const TONE = { paid: 'success', partial: 'warning', unpaid: 'danger', none: 'muted' } as const;

export interface GroupPayViewProps {
  groups: readonly { id: string; name: string }[];
  groupId: string | null;
  onGroup: (id: string) => void;
  period: string;
  current: string;
  onStep: (step: -1 | 1) => void;
  method: QuickMethod;
  onMethod: (m: QuickMethod) => void;
  data: GroupPay | null;
  /** Toʻlovi ketayotgan yoki roʻyxatda hali koʻrinmagan oʻquvchilar — tugmasi band. */
  busyIds: ReadonlySet<string>;
  onPay: (row: GroupPayRow) => void;
  onOther: (studentId: string) => void;
  onOpen: (studentId: string) => void;
  onSearch: () => void;
}

const PAY_BTN =
  'min-h-11 shrink-0 rounded-lg px-3 text-sm font-semibold active:opacity-70 disabled:opacity-50';

/** Summa shu oylikdan boshqacha boʻlsa — nega: qaysi oylar (T-530) va/yoki boshqa guruh qarzi. */
const whyMore = (r: GroupPayRow, period: string): string =>
  [
    r.olderDebt > 0n && g.debtMonths.replace('{months}', formatMonthList(r.debtPeriods, period)),
    r.otherDebt > 0n && g.otherDebt.replace('{amount}', formatMoney(r.otherDebt)),
  ]
    .filter(Boolean)
    .join(', ');

interface RowProps {
  r: GroupPayRow;
  busy: boolean;
  period: string;
  /** Joriy oy: avans koʻrinadi va hisobsiz oʻquvchidan ham toʻlov olinadi (T-240). */
  now: boolean;
  onPay: () => void;
  onOther: () => void;
  onOpen: () => void;
}

function Row(p: RowProps) {
  const { r } = p;
  const why = whyMore(r, p.period);
  const sub =
    r.status === 'none'
      ? null
      : g.dueLine.replace('{due}', formatMoney(r.due)).replace('{paid}', formatMoney(r.paid));
  return (
    <li className="flex flex-wrap items-center gap-x-3 border-b border-border px-4 py-2 last:border-0">
      <button
        type="button"
        className="flex min-h-11 min-w-0 flex-1 flex-col text-left"
        onClick={p.onOpen}
      >
        <span className="flex flex-wrap items-center gap-x-2">
          <span className="text-base break-words text-text">{r.name}</span>
          <StatusChip tone={TONE[r.status]}>{g.status[r.status]}</StatusChip>
        </span>
        {sub && <span className="text-sm text-text-muted">{sub}</span>}
        {p.now && r.advance > 0n && (
          <span className="text-sm text-success">
            {g.advance.replace('{amount}', formatMoney(r.advance))}
          </span>
        )}
      </button>
      {r.toClose > 0n && (
        <button
          type="button"
          disabled={p.busy}
          onClick={p.onPay}
          className={`${PAY_BTN} bg-primary text-primary-text`}
        >
          {g.pay.replace('{amount}', formatMoney(r.toClose))}
        </button>
      )}
      {p.now && r.status === 'none' && r.toClose === 0n && (
        <button type="button" onClick={p.onOther} className={`${PAY_BTN} text-link`}>
          {g.payAny}
        </button>
      )}
      {/* To'liq qatorda: tor telefonda tugma yonida siqilib qolmasin */}
      {r.toClose > 0n && why && (
        <p className="basis-full pb-1 text-right text-sm text-warning">{why}</p>
      )}
    </li>
  );
}

function Totals({ d }: { d: GroupPay }) {
  return (
    <div className="grid grid-cols-2 gap-2">
      <KpiTile label={g.paidCount} value={`${d.paidCount} / ${d.billedCount}`} tone="success" />
      <KpiTile
        label={g.debtors}
        value={String(d.debtorCount)}
        tone={d.debtorCount ? 'danger' : 'default'}
      />
      <div className="col-span-2 grid">
        <KpiTile label={g.collected} value={formatMoney(d.collected)} />
      </div>
    </div>
  );
}

function Toolbar(p: GroupPayViewProps & { onPickGroup: () => void }) {
  const group = p.groups.find((x) => x.id === p.groupId);
  return (
    <>
      <header className="px-2">
        <h1 className="text-xl font-semibold text-text">{g.title}</h1>
        <p className="text-sm text-text-muted">{g.hint}</p>
      </header>
      <Section>
        <ListItem
          title={group?.name ?? g.chooseGroup}
          subtitle={g.group}
          after={<ChevronDown className="size-5 text-text-muted" aria-hidden />}
          onClick={p.onPickGroup}
        />
        <ListItem
          before={<Search className="size-5 text-link" aria-hidden />}
          title={<span className="text-link">{g.search}</span>}
          onClick={p.onSearch}
        />
      </Section>
      <PeriodBar period={p.period} current={p.current} onStep={p.onStep} />
      <Segmented
        label={g.method}
        value={p.method}
        onChange={p.onMethod}
        options={[
          { value: 'cash', label: t.staffPay.methods.cash },
          { value: 'card', label: t.staffPay.methods.card },
        ]}
      />
    </>
  );
}

function ConfirmPay(p: {
  period: string;
  ask: GroupPayRow | null;
  method: QuickMethod;
  onClose: () => void;
  onPay: (r: GroupPayRow) => void;
  onOther: (studentId: string) => void;
}) {
  const { ask } = p;
  const why = ask && whyMore(ask, p.period);
  const title = ask
    ? g.confirmTitle
        .replace('{name}', ask.name)
        .replace('{amount}', formatMoney(ask.toClose))
        .replace('{method}', t.staffPay.methods[p.method])
    : '';
  const run = (f: () => void) => () => {
    p.onClose();
    f();
  };
  return (
    <ActionSheet
      open={ask !== null}
      title={title}
      cancelLabel={t.staffKit.cancel}
      onClose={p.onClose}
      actions={
        ask
          ? [
              { label: g.confirm, onSelect: run(() => p.onPay(ask)) },
              { label: g.otherAmount, onSelect: run(() => p.onOther(ask.studentId)) },
            ]
          : []
      }
    >
      {why && <p className="px-4 pb-3 text-center text-sm text-text">{why}</p>}
    </ActionSheet>
  );
}

/**
 * T-225 Toʻlovlar (Sherzod modeli): guruh va oy → kim toʻlagan, kim qarzdor; har qatorda bitta
 * «Toʻladi» (shu oyni yopadigan summa). Boshqa summa/muddat — toʻliq forma (MS-07).
 */
export function GroupPayView(p: GroupPayViewProps) {
  const [pickGroup, setPickGroup] = useState(false);
  const [ask, setAsk] = useState<GroupPayRow | null>(null);
  return (
    <main className="flex flex-col gap-3 p-2 pt-3 pb-6">
      <Toolbar {...p} onPickGroup={() => setPickGroup(true)} />
      {p.data && <Totals d={p.data} />}
      {p.data && (
        <Section>
          {p.data.rows.length === 0 && <EmptyRow text={g.empty} />}
          {p.data.rows.map((r) => (
            <Row
              key={r.studentId}
              r={r}
              busy={p.busyIds.has(r.studentId)}
              period={p.period}
              now={p.period === p.current}
              onPay={() => setAsk(r)}
              onOther={() => p.onOther(r.studentId)}
              onOpen={() => p.onOpen(r.studentId)}
            />
          ))}
        </Section>
      )}
      <ActionSheet
        open={pickGroup}
        title={g.chooseGroup}
        cancelLabel={t.staffKit.cancel}
        onClose={() => setPickGroup(false)}
        actions={p.groups.map((x) => ({
          label: x.name,
          onSelect: () => {
            setPickGroup(false);
            p.onGroup(x.id);
          },
        }))}
      />
      <ConfirmPay
        ask={ask}
        period={p.period}
        method={p.method}
        onClose={() => setAsk(null)}
        onPay={p.onPay}
        onOther={p.onOther}
      />
    </main>
  );
}

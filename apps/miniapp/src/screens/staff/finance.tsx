import type { DebtorItem, ExpenseItem, MonthlyPnLSummary } from '@lg/contracts';
import { formatMoney, miniappMessages as t } from '@lg/i18n';
import {
  HeroCard,
  type IconTone,
  InlineButton,
  ListItem,
  type QuickAction,
  QuickActions,
  Section,
  SectionTitle,
  ShareCard,
  ToneIcon,
} from '@lg/ui-tg';
import {
  Ellipsis,
  HandCoins,
  House,
  type LucideIcon,
  Megaphone,
  Package,
  Users,
  Wrench,
  Zap,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { dayText } from '../../data/day-text.js';
import { sharePercents } from '../../data/share.js';
import { DebtorRow } from './debtor-row.js';
import { EmptyRow, Pair } from './form-kit.js';
import { MonthHead } from './month-head.js';
import { SoftButton } from './person-row.js';

const c = t.fin;
const plain = (v: bigint) => formatMoney(v, { withCurrency: false });
const Sum = ({ v }: { v: string }) => (
  <span className="text-base font-bold text-text tabular-nums">{plain(BigInt(v))}</span>
);

/** Bazis punkt → foiz (bitta kasr): 2850 → «tushumning 28,5%». */
export const marginText = (bp: number): string =>
  c.margin.replace('{n}', String(Math.round(bp / 10) / 10).replace('.', ','));

const revenueCell = (pnl: MonthlyPnLSummary) => ({
  key: 'sum',
  value: plain(BigInt(pnl.revenue)),
  label: c.revenue,
  note: pnl.payerCount > 0 ? c.payers.replace('{n}', String(pnl.payerCount)) : undefined,
});

/** Foyda: oylik tasdiqlanmagan boʻlsa — «oyliklarsiz»; zarar — alohida soʻz bilan. */
function profitCell(pnl: MonthlyPnLSummary) {
  const net = BigInt(pnl.netProfit);
  const note = pnl.payrollPending ? c.netNoPayroll : net > 0n && marginText(pnl.profitMarginBp);
  return {
    key: 'net',
    value: plain(net < 0n ? -net : net),
    label: net < 0n ? c.loss : c.net,
    note: note || undefined,
  };
}

const METHOD_TONES: Record<string, IconTone> = {
  cash: 'green',
  bank: 'teal',
  card: 'blue',
  other: 'slate',
};

/** Usullar: kattasi birinchi, yigʻma chiziq bilan. */
function Methods({ byMethod }: { byMethod: MonthlyPnLSummary['revenueByMethod'] }) {
  const names: Record<string, string> = c.methods;
  const rows = Object.entries(byMethod)
    .map(([key, v]) => ({ key, amount: BigInt(v) }))
    .sort((a, b) => (a.amount < b.amount ? 1 : -1));
  if (rows.length === 0) return null;
  const percents = sharePercents(rows.map((r) => r.amount));
  return (
    <section className="flex flex-col gap-2">
      <SectionTitle>{c.byMethod}</SectionTitle>
      <ShareCard
        items={rows.map((r, i) => ({
          key: r.key,
          label: names[r.key] ?? r.key,
          value: plain(r.amount),
          percent: percents[i] ?? 0,
          tone: METHOD_TONES[r.key] ?? 'slate',
        }))}
      />
    </section>
  );
}

const CATEGORY: Record<ExpenseItem['category'], { icon: LucideIcon; tone: IconTone }> = {
  rent: { icon: House, tone: 'indigo' },
  utilities: { icon: Zap, tone: 'amber' },
  marketing: { icon: Megaphone, tone: 'rose' },
  salary: { icon: Users, tone: 'slate' },
  supplies: { icon: Package, tone: 'teal' },
  maintenance: { icon: Wrench, tone: 'blue' },
  other: { icon: Ellipsis, tone: 'slate' },
};

/** Ustozlar oyligi — xarajatlar oxirida: summasi yoki «Hali tasdiqlanmagan». */
function PayrollRow({
  pnl,
  onOpen,
}: {
  pnl: MonthlyPnLSummary;
  onOpen?: (() => void) | undefined;
}) {
  return (
    <ListItem
      before={<ToneIcon icon={HandCoins} tone="violet" />}
      title={c.payroll}
      subtitle={pnl.payrollPending ? c.payrollPending : c.payrollApproved}
      after={
        pnl.payrollPending ? (
          onOpen && <SoftButton label={c.payrollOpen} onClick={onOpen} />
        ) : (
          <Sum v={pnl.payroll} />
        )
      }
      {...(!pnl.payrollPending && onOpen ? { onClick: onOpen } : {})}
    />
  );
}

export interface FinanceViewProps {
  pnl: MonthlyPnLSummary;
  period: string;
  today: string;
  /** «Toʻlovlar», «Toʻlovlar tarixi», «Oyliklar», «Hisobotlar» — ruxsat boʻyicha. */
  links: readonly QuickAction[];
  debtors?: ReactNode;
  /** `null` — `expense.manage` yo'q: jami va oylik qatori koʻrinadi. */
  expenses: readonly ExpenseItem[] | null;
  onPeriod: (step: -1 | 1) => void;
  onAdd: () => void;
  onExpense: (e: ExpenseItem) => void;
  /** Shu oyning oyligi; ruxsat boʻlmasa — berilmaydi. */
  onPayroll?: (() => void) | undefined;
  onMore?: (() => void) | undefined;
}

function Expenses(p: FinanceViewProps) {
  const { expenses, pnl } = p;
  return (
    <>
      <Section
        title={c.list.replace('{sum}', plain(BigInt(pnl.expenses)))}
        action={expenses ? { label: c.add, onClick: p.onAdd } : undefined}
      >
        {expenses?.length === 0 && <EmptyRow text={c.listEmpty} />}
        {expenses?.map((e) => (
          <ListItem
            key={e.id}
            before={<ToneIcon {...CATEGORY[e.category]} />}
            title={c.categories[e.category]}
            subtitle={[dayText(e.date, p.today), e.note].filter(Boolean).join(' · ')}
            after={<Sum v={e.amount} />}
            onClick={() => p.onExpense(e)}
          />
        ))}
        <PayrollRow pnl={pnl} onOpen={p.onPayroll} />
      </Section>
      {p.onMore && <InlineButton onClick={p.onMore}>{t.staffKit.more}</InlineButton>}
    </>
  );
}

/** MS-27 Moliya (T-143, T-156, T-561, FR-FIN-2/3): tushum va foyda, qarzdorlar, xarajatlar. */
export function FinanceView(p: FinanceViewProps) {
  const { pnl } = p;
  return (
    <main className="flex flex-col gap-4 px-3.5 pt-3 pb-6">
      <MonthHead
        title={c.title}
        period={p.period}
        current={p.today.slice(0, 7)}
        onStep={p.onPeriod}
      />
      <Pair
        left={
          <>
            <HeroCard cells={[revenueCell(pnl), profitCell(pnl)]} />
            <QuickActions oneRow fill items={p.links} />
            {p.debtors}
          </>
        }
        right={
          <>
            <Methods byMethod={pnl.revenueByMethod} />
            <Expenses {...p} />
          </>
        }
      />
    </main>
  );
}

/** Koʻk karta — `finance.view` yoʻq xodimga: faqat qarz, tushum va foydasiz. */
export const DebtHero = (p: { total: bigint; count: number; onAll: () => void }) => (
  <HeroCard
    cells={[
      { key: 'sum', value: plain(p.total), label: t.debtors.owed, onClick: p.onAll },
      { key: 'n', value: String(p.count), label: t.debtors.people, onClick: p.onAll },
    ]}
  />
);

/** Moliyadagi qarzdorlar: birinchi bir nechtasi, «Toʻladi» qatorning oʻzida; qolgani — «Hammasi N». */
export function MoneyDebtors(p: {
  items: readonly DebtorItem[];
  total: bigint;
  count: number;
  /** Nechtasi koʻrinadi. */
  limit: number;
  /** Jami summa sarlavhada emas, tepadagi kartada (`DebtHero`). */
  inHero?: boolean;
  onAll: () => void;
  onOpen: (d: DebtorItem) => void;
  onPay?: ((d: DebtorItem) => void) | undefined;
}) {
  if (p.count === 0)
    return (
      <Section title={c.debtorsNone}>
        <EmptyRow text={t.debtors.empty} />
      </Section>
    );
  return (
    <Section
      title={p.inHero ? t.debtors.title : c.debtors.replace('{sum}', plain(p.total))}
      action={{ label: c.allDebtors.replace('{n}', String(p.count)), onClick: p.onAll }}
    >
      {p.items.slice(0, p.limit).map((d) => (
        <DebtorRow
          key={d.id}
          d={d}
          onOpen={() => p.onOpen(d)}
          onPay={p.onPay && (() => p.onPay?.(d))}
          inline={!p.inHero}
        />
      ))}
    </Section>
  );
}

/** Foydani koʻrish ruxsati yoʻq xodimda «Moliya»: tushum va foydasiz, faqat pul ishlari (T-545). */
export function MoneyHomeView(p: {
  hero?: ReactNode;
  links: readonly QuickAction[];
  debtors?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <main className="flex flex-col gap-4 px-3.5 pt-3 pb-3">
      <h1 className="px-1 text-2xl font-bold text-text">{c.title}</h1>
      {p.hero}
      <div className="desk:@container">
        <div className="flex flex-col gap-4 @2xl:grid @2xl:grid-cols-2 @2xl:grid-rows-[auto_1fr] @2xl:items-start @2xl:gap-5">
          <QuickActions oneRow fill items={p.links} />
          {p.debtors && (
            <div className="flex min-w-0 flex-col gap-4 @2xl:col-start-2 @2xl:row-span-2 @2xl:row-start-1">
              {p.debtors}
            </div>
          )}
          {p.children}
        </div>
      </div>
    </main>
  );
}

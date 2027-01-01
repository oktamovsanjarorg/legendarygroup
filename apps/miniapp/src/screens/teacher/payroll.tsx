import { capitalize, formatMoney, miniappMessages as t, monthName } from '@lg/i18n';
import {
  BottomSheet,
  EmptyState,
  HeroCard,
  ListItem,
  MoneyText,
  Section,
  StatusChip,
  ToneIcon,
  ToneMark,
  useWide,
} from '@lg/ui-tg';
import { PayrollDesk } from './payroll-desk.js';
import { Check, Clock3 } from 'lucide-react';
import { groupTones } from '../../data/group-tones.js';
import { shortNames } from '../../data/student-pages.js';
import { groupMark } from '../../data/teacher-students.js';
import { Pair, Screen } from '../staff/form-kit.js';

export type PayrollState = 'draft' | 'approved' | 'paid';

export interface PayrollMonth {
  id: string;
  /** `2026-12`. */
  period: string;
  title: string;
  total: bigint;
  state: PayrollState;
}

const CHIP = {
  draft: { tone: 'muted', label: t.payroll.draft },
  approved: { tone: 'info', label: t.payroll.approved },
  paid: { tone: 'success', label: t.payroll.paid },
} as const;

export function PayrollChip({ state }: { state: PayrollState }) {
  return <StatusChip tone={CHIP[state].tone}>{CHIP[state].label}</StatusChip>;
}

export interface ListProps {
  months: readonly PayrollMonth[];
  onOpen: (m: PayrollMonth) => void;
  /** T-521: shu oy oʻz guruhlari tushumi (BR-49). */
  revenue?: { title: string; rows: readonly { id: string; title: string; amount: bigint }[] };
  /** Oxirgi oydagi foiz; 0 yoki yoʻq boʻlsa kartada faqat summa. */
  rate?: number | undefined;
  /** Ochilgan oy: tafsiloti shu sahifa ustidagi oynada. */
  opened?: { title: string; detail: PayrollDetail | undefined; onClose: () => void };
}

const plain = (a: bigint) => formatMoney(a, { withCurrency: false });

function Hero({ month, rate, onOpen }: { month: PayrollMonth; rate?: number; onOpen: () => void }) {
  const label = `${monthName(month.period)}, ${t.staffPayroll.stateNames[month.state]}`;
  return (
    <HeroCard
      cells={[
        { key: 'total', value: plain(month.total), label, onClick: onOpen },
        ...(rate ? [{ key: 'rate', value: `${rate}%`, label: t.payroll.ofRevenue }] : []),
      ]}
    />
  );
}

function Revenue({ revenue }: { revenue: NonNullable<ListProps['revenue']> }) {
  const tones = groupTones(revenue.rows.map((r) => ({ id: r.id, name: r.title })));
  const shorts = shortNames(revenue.rows.map((r) => r.title));
  return (
    <Section title={revenue.title}>
      {revenue.rows.map((x, i) => (
        <ListItem
          key={x.id}
          before={
            <ToneMark text={groupMark(shorts[i] ?? x.title)} tone={tones.get(x.id) ?? 'blue'} />
          }
          title={x.title}
          after={<MoneyText amount={x.amount} />}
        />
      ))}
    </Section>
  );
}

function Past({
  months,
  year,
  onOpen,
}: {
  months: readonly PayrollMonth[];
  year: string;
  onOpen: ListProps['onOpen'];
}) {
  return (
    <Section title={t.payroll.past}>
      {months.map((m) => (
        <ListItem
          key={m.id}
          before={
            m.state === 'draft' ? (
              <ToneIcon icon={Clock3} tone="slate" />
            ) : (
              <ToneIcon icon={Check} tone="green" />
            )
          }
          title={`${capitalize(monthName(m.period))}${m.period.startsWith(year) ? '' : `, ${m.period.slice(0, 4)}`}`}
          subtitle={capitalize(t.staffPayroll.stateNames[m.state])}
          after={
            <span className="text-base font-semibold text-text tabular-nums">{plain(m.total)}</span>
          }
          chevron
          onClick={() => onOpen(m)}
        />
      ))}
    </Section>
  );
}

/** MT-18 Oyligim (FR-SAL-4, T-557, T-601): faqat oʻz hisobi — oxirgi oy, guruhlar tushumi, oldingi oylar. */
export function PayrollView(p: ListProps) {
  const { months, onOpen, revenue, rate, opened } = p;
  const [last, ...past] = months;
  const wide = useWide();
  const sheet = opened && (
    <BottomSheet label={opened.title} onClose={opened.onClose} cards>
      {opened.detail && <PayrollDetailView d={opened.detail} />}
    </BottomSheet>
  );
  if (wide)
    return (
      <>
        <PayrollDesk {...p} />
        {sheet}
      </>
    );
  return (
    <Screen title={t.teacherMore.payroll}>
      {last ? (
        <Hero month={last} {...(rate ? { rate } : {})} onOpen={() => onOpen(last)} />
      ) : (
        <EmptyState title={t.payroll.empty} hint={t.payroll.emptyHint} />
      )}
      <Pair
        left={revenue && revenue.rows.length > 0 && <Revenue revenue={revenue} />}
        right={
          last &&
          past.length > 0 && <Past months={past} year={last.period.slice(0, 4)} onOpen={onOpen} />
        }
      />
      {sheet}
    </Screen>
  );
}

export interface PayrollDetail {
  month: PayrollMonth;
  fixed: bigint;
  percent: { rate: number; amount: bigint };
  substituteLessons: { count: number; amount: bigint };
  bonus: bigint;
  penalty: bigint;
  /** Oldin berilgan avans — oylikdan ushlab qolinadi (BR-28). */
  advance: bigint;
  /** BR-50: berilgani (avans bilan) va qolgani. */
  given: bigint;
  left: bigint;
  /** Q-33: ism + summa (to'lov usulisiz). */
  byStudent: readonly { name: string; amount: bigint }[];
}

const money = (a: bigint) => <MoneyText amount={a} />;

function Parts({ d }: { d: PayrollDetail }) {
  return (
    <Section>
      {d.fixed > 0n && <ListItem title={t.payroll.fixed} after={money(d.fixed)} />}
      {(d.percent.rate > 0 || d.percent.amount !== 0n) && (
        <ListItem
          title={t.payroll.percent.replace('{p}', String(d.percent.rate))}
          after={money(d.percent.amount)}
        />
      )}
      {d.substituteLessons.count > 0 && (
        <ListItem
          title={t.payroll.lessons.replace('{n}', String(d.substituteLessons.count))}
          after={money(d.substituteLessons.amount)}
        />
      )}
      {d.bonus > 0n && <ListItem title={t.payroll.bonus} after={money(d.bonus)} />}
      {d.penalty > 0n && <ListItem title={t.payroll.penalty} after={money(-d.penalty)} />}
      {d.advance > 0n && <ListItem title={t.payroll.advance} after={money(-d.advance)} />}
      <ListItem
        title={<span className="font-semibold">{t.payroll.total}</span>}
        after={<MoneyText amount={d.month.total} className="text-base font-bold" />}
      />
    </Section>
  );
}

/** Oy tafsiloti (FR-SAL-3): qismlar va oʻquvchilar boʻyicha — «Oyligim» ustidagi oynada. */
export function PayrollDetailView({ d }: { d: PayrollDetail }) {
  return (
    <>
      <header className="flex items-center justify-between px-1">
        <h2 className="text-xl font-semibold text-text">{capitalize(d.month.title)}</h2>
        <PayrollChip state={d.month.state} />
      </header>
      <Parts d={d} />
      {d.month.state !== 'draft' && (
        <Section>
          <ListItem title={t.payroll.given} after={money(d.given)} />
          <ListItem title={t.payroll.left} after={money(d.left)} />
        </Section>
      )}
      {d.byStudent.length > 0 && (
        <Section title={t.payroll.byStudent}>
          {d.byStudent.map((x) => (
            <ListItem key={x.name} title={x.name} after={money(x.amount)} />
          ))}
        </Section>
      )}
    </>
  );
}

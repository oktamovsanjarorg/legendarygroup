import { capitalize, miniappMessages as t } from '@lg/i18n';
import { EmptyState, ListItem, MoneyText, Section, StatusChip } from '@lg/ui-tg';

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

/** Kompyuterda ikki boʻlim yonma-yon. */
const PAIR = 'flex flex-col gap-4 @xl:grid @xl:grid-cols-2 @xl:items-start @xl:gap-5';

interface ListProps {
  months: readonly PayrollMonth[];
  onOpen: (m: PayrollMonth) => void;
  /** T-521: shu oy oʻz guruhlari tushumi (BR-49). */
  revenue?: { title: string; rows: readonly { id: string; title: string; amount: bigint }[] };
}

/** MT-18 Oyligim (FR-SAL-4, T-557): faqat oʻz hisobi — oylar holati bilan va guruhlari tushumi. */
export function PayrollView({ months, onOpen, revenue }: ListProps) {
  return (
    <main className="flex flex-col gap-4 px-3.5 pt-3 pb-3 desk:@container">
      <h1 className="px-1 text-2xl font-bold text-text">{t.teacherMore.payroll}</h1>
      <div className={PAIR}>
        {months.length === 0 ? (
          <EmptyState title={t.payroll.empty} hint={t.payroll.emptyHint} />
        ) : (
          <Section title={t.payroll.months}>
            {months.map((m) => (
              <ListItem
                key={m.id}
                title={capitalize(m.title)}
                meta={<PayrollChip state={m.state} />}
                after={<MoneyText amount={m.total} className="text-base font-semibold text-text" />}
                chevron
                onClick={() => onOpen(m)}
              />
            ))}
          </Section>
        )}
        {revenue && revenue.rows.length > 0 && (
          <Section title={revenue.title}>
            {revenue.rows.map((x) => (
              <ListItem key={x.id} title={x.title} after={<MoneyText amount={x.amount} />} />
            ))}
          </Section>
        )}
      </div>
    </main>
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

/** MT-11 → oy tafsiloti (FR-SAL-3): qismlar va o'quvchilar bo'yicha. */
export function PayrollDetailView({ d }: { d: PayrollDetail }) {
  return (
    <main className="flex flex-col gap-4 px-3.5 pt-3 pb-6 desk:@container">
      <header className="flex items-center justify-between px-1">
        <h1 className="text-xl font-semibold text-text">{d.month.title}</h1>
        <PayrollChip state={d.month.state} />
      </header>
      <div className={PAIR}>
        <div className="flex min-w-0 flex-col gap-4">
          <Section>
            <ListItem title={t.payroll.fixed} after={money(d.fixed)} />
            <ListItem
              title={t.payroll.percent.replace('{p}', String(d.percent.rate))}
              after={money(d.percent.amount)}
            />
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
          {d.month.state !== 'draft' && (
            <Section>
              <ListItem title={t.payroll.given} after={money(d.given)} />
              <ListItem title={t.payroll.left} after={money(d.left)} />
            </Section>
          )}
        </div>
        {d.byStudent.length > 0 && (
          <Section title={t.payroll.byStudent}>
            {d.byStudent.map((s) => (
              <ListItem key={s.name} title={s.name} after={money(s.amount)} />
            ))}
          </Section>
        )}
      </div>
    </main>
  );
}

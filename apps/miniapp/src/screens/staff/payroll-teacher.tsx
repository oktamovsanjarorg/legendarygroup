import type {
  PayrollItem,
  PayrollPayout,
  PayrollRunDetail,
  TeacherPayrollSummary,
} from '@lg/contracts';
import { formatMoney, formatYmd, miniappMessages as t, monthName, capitalize } from '@lg/i18n';
import {
  HeroCard,
  type IconTone,
  ListItem,
  MoneyInput,
  MoneyText,
  Section,
  ToneIcon,
  useMainButton,
} from '@lg/ui-tg';
import {
  Banknote,
  CircleMinus,
  HandCoins,
  type LucideIcon,
  Percent,
  Repeat,
  SlidersHorizontal,
  Star,
} from 'lucide-react';
import { useState } from 'react';
import { isManual, itemHint, itemTitle } from '../../data/staff-payroll.js';
import { Fields, Pair, Screen } from './form-kit.js';
import { ConfirmSheet } from './kit.js';
import { MenuRows, menuRows } from './menu-rows.js';
import { PeriodSwitch } from './month-head.js';

const c = t.staffPayroll;

const plain = (v: string) => formatMoney(BigInt(v), { withCurrency: false });

const ITEM_LOOK: Record<PayrollItem['kind'], { icon: LucideIcon; tone: IconTone }> = {
  fixed: { icon: Banknote, tone: 'blue' },
  percent: { icon: Percent, tone: 'violet' },
  per_lesson: { icon: Repeat, tone: 'teal' },
  bonus: { icon: Star, tone: 'green' },
  penalty: { icon: CircleMinus, tone: 'red' },
  advance: { icon: HandCoins, tone: 'amber' },
  adjustment: { icon: SlidersHorizontal, tone: 'slate' },
};

export interface PayrollTeacherProps {
  period: string;
  /** Bugungi oy: undan keyingisiga oʻtilmaydi. */
  current?: string | undefined;
  onStep?: ((s: -1 | 1) => void) | undefined;
  summary: TeacherPayrollSummary;
  status: PayrollRunDetail['status'];
  busy: boolean;
  onAdjust: () => void;
  onRemove: (item: PayrollItem) => void;
  onGive: (amount: bigint) => void;
  onRemoveGiven: (payout: PayrollPayout) => void;
  onAdvance?: (() => void) | undefined;
  /** Shartnoma qatori: «40%, hamma guruhlari». */
  contract?: { terms: string; onOpen: () => void } | undefined;
}

/** `Dekabr, hisoblanyapti`. */
export const periodState = (period: string, status: PayrollRunDetail['status']): string =>
  `${capitalize(monthName(period))}, ${c.stateNames[status]}`;

export function TeacherHero({ balance }: { balance: PayrollRunDetail['balance'] }) {
  return (
    <HeroCard
      cells={[
        { key: 'left', value: plain(balance.left), label: c.toGive },
        { key: 'given', value: plain(balance.given), label: c.givenShort },
      ]}
    />
  );
}

function GivenList({ p }: { p: PayrollTeacherProps }) {
  const [remove, setRemove] = useState<PayrollPayout | null>(null);
  if (p.summary.payouts.length === 0) return null;
  return (
    <Section title={c.givenList}>
      {p.summary.payouts.map((x) => (
        <ListItem
          key={x.id}
          title={formatYmd(x.paidOn)}
          after={<MoneyText amount={BigInt(x.amount)} />}
          onClick={() => setRemove(x)}
        />
      ))}
      <ConfirmSheet
        open={remove !== null}
        title={c.removeGiven}
        action={c.removeItem}
        danger
        onClose={() => setRemove(null)}
        onConfirm={() => remove && p.onRemoveGiven(remove)}
      />
    </Section>
  );
}

/** Tasdiqlangan hisob: summa tayyor (qoldiq), xohlasa kamroq yoziladi; tasdiq so'raladi. */
function GiveForm({ p, left }: { p: PayrollTeacherProps; left: bigint }) {
  const [amount, setAmount] = useState<bigint | null>(left);
  const [ask, setAsk] = useState(false);
  useMainButton({
    text: c.give,
    disabled: amount === null || amount <= 0n || amount > left,
    loading: p.busy,
    onClick: () => setAsk(true),
  });
  return (
    <>
      <Fields title={c.giveTitle} footer={c.giveHint}>
        <MoneyInput label={c.amount} value={amount} onChange={setAmount} />
      </Fields>
      <ConfirmSheet
        open={ask}
        title={c.giveAsk
          .replace('{name}', p.summary.teacherName)
          .replace('{sum}', formatMoney(amount ?? 0n))}
        action={c.give}
        onClose={() => setAsk(false)}
        onConfirm={() => amount !== null && p.onGive(amount)}
      />
    </>
  );
}

/** «Qanday hisoblandi»: har qator alohida; qoʻlda yozilgani qoralamada olib tashlanadi. */
function Items({ p, onRemove }: { p: PayrollTeacherProps; onRemove: (i: PayrollItem) => void }) {
  const draft = p.status === 'draft';
  return (
    <Section title={c.how}>
      {p.summary.items.map((i) => (
        <ListItem
          key={i.id}
          before={<ToneIcon {...ITEM_LOOK[i.kind]} />}
          title={itemTitle(i)}
          subtitle={itemHint(i)}
          after={
            <span
              className={`text-base font-bold tabular-nums ${BigInt(i.amount) < 0n ? 'text-danger' : 'text-text'}`}
            >
              {plain(i.amount)}
            </span>
          }
          onClick={draft && isManual(i) ? () => onRemove(i) : undefined}
        />
      ))}
    </Section>
  );
}

const actions = (p: PayrollTeacherProps) =>
  menuRows([
    p.status === 'draft' && { icon: Star, tone: 'green', text: c.adjustTitle, run: p.onAdjust },
    !!p.onAdvance && { icon: HandCoins, tone: 'blue', text: c.advanceRow, run: p.onAdvance },
    !!p.contract && {
      icon: SlidersHorizontal,
      tone: 'slate',
      text: c.contractRow,
      hint: p.contract.terms,
      run: p.contract.onOpen,
    },
  ]);

/** MS-28a Bitta xodim: berish kerak boʻlgani tepada, qanday chiqqani tagida. */
export function PayrollTeacherView(p: PayrollTeacherProps) {
  const [remove, setRemove] = useState<PayrollItem | null>(null);
  const { summary: s } = p;
  const left = BigInt(s.balance.left);
  return (
    <Screen
      title={s.teacherName}
      subtitle={periodState(p.period, p.status)}
      action={
        p.onStep &&
        p.current && <PeriodSwitch period={p.period} current={p.current} onStep={p.onStep} />
      }
    >
      <Pair
        left={
          <>
            <TeacherHero balance={s.balance} />
            {p.status === 'approved' && left > 0n && (
              <GiveForm key={s.balance.left} p={p} left={left} />
            )}
            <Items p={p} onRemove={setRemove} />
          </>
        }
        right={
          <>
            <MenuRows rows={actions(p)} busy={p.busy} />
            <GivenList p={p} />
          </>
        }
      />
      <ConfirmSheet
        open={remove !== null}
        title={c.removeTitle}
        action={c.removeItem}
        danger
        onClose={() => setRemove(null)}
        onConfirm={() => remove && p.onRemove(remove)}
      />
    </Screen>
  );
}

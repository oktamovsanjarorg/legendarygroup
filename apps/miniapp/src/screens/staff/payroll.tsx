import type { PayrollRunDetail, TeacherPayrollSummary } from '@lg/contracts';
import {
  formatDateTime,
  formatMoney,
  formatPeriod,
  formatTime,
  formatYmd,
  miniappMessages as t,
} from '@lg/i18n';
import {
  HeroCard,
  MoneyInput,
  type QuickAction,
  QuickActions,
  Section,
  TextArea,
  useMainButton,
} from '@lg/ui-tg';
import { FileText, HandCoins, Star } from 'lucide-react';
import { useState } from 'react';
import { dayText } from '../../data/day-text.js';
import { shiftPeriod } from '../../data/staff-finance.js';
import type { RunPhase } from '../../data/staff-payroll.js';
import { EmptyRow, Fields, Pair, Screen } from './form-kit.js';
import { ChoiceSection, ConfirmSheet } from './kit.js';
import { MonthHead } from './month-head.js';
import { PayrollDeskView } from './payroll-desk.js';
import { PersonRow, SoftButton } from './person-row.js';

const c = t.staffPayroll;

export type RunAction = 'generate' | 'approve' | 'pay';

/**
 * Pastdagi asosiy tugma — bosqichga qarab; `canApprove` — `approval.decide`. Hisob bor boʻlsa
 * «Qayta hisoblash» sahifaning oʻzida (T-561).
 */
export function mainAction(phase: RunPhase, canApprove: boolean): RunAction | null {
  if (phase === 'none') return 'generate';
  if (phase === 'ready') return canApprove ? 'approve' : null;
  return phase === 'approved' ? 'pay' : null;
}

const LABEL: Record<RunAction, string> = { generate: c.generate, approve: c.approve, pay: c.pay };

const plain = (v: string) => formatMoney(BigInt(v), { withCurrency: false });

const payTitle = (run: PayrollRunDetail | null): string =>
  c.payTitle.replace('{sum}', formatMoney(BigInt(run?.balance.left ?? '0')));

/** «4 640 000 dan 500 000 berildi» yoki «Hali berilmagan». */
const rowText = ({ balance: b }: TeacherPayrollSummary): string =>
  b.given === '0'
    ? c.rowNone
    : c.rowGiven.replace('{a}', plain(b.accrued)).replace('{g}', plain(b.given));

function RunHero({ run, phase }: { run: PayrollRunDetail; phase: RunPhase }) {
  const { left, given } = run.balance;
  return (
    <HeroCard
      cells={[
        {
          key: 'left',
          value: plain(left),
          label: c.toGive,
          note: given === '0' ? undefined : c.givenNote.replace('{sum}', plain(given)),
        },
        {
          key: 'n',
          value: String(run.teachers.length),
          label: c.teachers,
          note: phase === 'none' ? undefined : c.phases[phase],
        },
      ]}
    />
  );
}

/** «Oxirgi hisob: bugun, 11:20.» */
export function generatedText(at: string, today: string): string {
  const date = new Date(at);
  const text = formatDateTime(date);
  const isToday = text.startsWith(formatYmd(today));
  const when = isToday ? c.generatedToday.replace('{time}', formatTime(date)) : text;
  return c.generatedAt.replace('{at}', when);
}

/** Qoralamada: «Qayta hisoblash», oxirgi hisob va qachondan tasdiqlash mumkin. */
function Recount({ p, run }: { p: PayrollViewProps; run: PayrollRunDetail }) {
  const hint = {
    open: c.openMonth.replace('{date}', dayText(`${shiftPeriod(p.period, 1)}-01`, p.today)),
    stale: c.stale,
  };
  const { phase } = p;
  return (
    <div className="flex flex-col gap-2">
      <SoftButton
        wide
        label={c.regenerate}
        disabled={p.busy}
        onClick={() => p.onAction('generate')}
      />
      <p className="px-3 text-center text-[15px] text-text-muted">
        {[
          run.generatedAt && generatedText(run.generatedAt, p.today),
          (phase === 'open' || phase === 'stale') && hint[phase],
        ]
          .filter(Boolean)
          .join(' ')}
      </p>
    </div>
  );
}

export interface PayrollViewProps {
  run: PayrollRunDetail | null;
  phase: RunPhase;
  period: string;
  today: string;
  canApprove: boolean;
  busy: boolean;
  onStep: (s: -1 | 1) => void;
  onAction: (a: RunAction) => void;
  onTeacher: (teacherId: string) => void;
  onContracts: () => void;
  onAdvances: () => void;
  onAdjust: () => void;
  /** Kompyuterda — jadval, asosiy tugma sarlavhada. */
  desk?: boolean;
}

function Teachers({ p }: { p: PayrollViewProps }) {
  const { run } = p;
  return (
    <Section title={c.staff} note={run?.teachers.length ? c.staffNote : undefined}>
      {!run && <EmptyRow text={c.notYet} />}
      {run?.teachers.length === 0 && <EmptyRow text={c.empty} />}
      {run?.teachers.map((s) => (
        <PersonRow
          key={s.teacherId}
          name={s.teacherName}
          subtitle={rowText(s)}
          onOpen={() => p.onTeacher(s.teacherId)}
          end={
            <span className="text-base font-bold text-text tabular-nums">
              {plain(s.balance.left)}
            </span>
          }
        />
      ))}
    </Section>
  );
}

/** Avans, bonus yoki jarima (faqat qoralamada), shartnoma. */
const tiles = (p: PayrollViewProps): QuickAction[] => [
  { key: 'a', label: c.advancesMenu, icon: HandCoins, tone: 'green', onClick: p.onAdvances },
  ...(p.run?.status === 'draft'
    ? [{ key: 'b', label: c.bonusMenu, icon: Star, tone: 'amber' as const, onClick: p.onAdjust }]
    : []),
  { key: 'c', label: c.contracts, icon: FileText, tone: 'blue', onClick: p.onContracts },
];

/** MS-28 Oyliklar (T-157, T-561): hisoblash → tekshirish → tasdiqlash → toʻlandi. */
export function PayrollView(p: PayrollViewProps) {
  const [ask, setAsk] = useState<'approve' | 'pay' | null>(null);
  const { run } = p;
  return (
    <>
      {p.desk ? <PayrollDeskView {...p} onAsk={setAsk} /> : <PayrollPhone p={p} onAsk={setAsk} />}
      <ConfirmSheet
        open={ask !== null}
        title={ask === 'pay' ? payTitle(run) : c.approveTitle}
        action={ask === 'pay' ? c.pay : c.approve}
        onClose={() => setAsk(null)}
        onConfirm={() => ask && p.onAction(ask)}
      />
    </>
  );
}

function PayrollPhone({
  p,
  onAsk,
}: {
  p: PayrollViewProps;
  onAsk: (a: 'approve' | 'pay') => void;
}) {
  const { run } = p;
  const action = mainAction(p.phase, p.canApprove);
  useMainButton({
    text: LABEL[action ?? 'generate'],
    visible: action !== null,
    loading: p.busy,
    onClick: () => (action === 'generate' ? p.onAction(action) : action && onAsk(action)),
  });
  return (
    <main className="flex flex-col gap-4 px-3.5 pt-3 pb-6">
      <MonthHead
        title={c.title}
        period={p.period}
        current={p.today.slice(0, 7)}
        onStep={p.onStep}
      />
      <Pair
        left={
          <>
            {run && run.teachers.length > 0 && <RunHero run={run} phase={p.phase} />}
            <Teachers p={p} />
          </>
        }
        right={
          <>
            <div className="desk:[&>div]:grid-cols-3">
              <QuickActions fill items={tiles(p)} />
            </div>
            {run?.status === 'draft' && <Recount p={p} run={run} />}
          </>
        }
      />
    </main>
  );
}

export interface AdjustBody {
  teacherId: string;
  kind: 'bonus' | 'penalty';
  amount: string;
  note: string;
}

/** BR-26 Bonus/jarima — sabab bilan. */
export function PayrollAdjustView(p: {
  period: string;
  staff: readonly { id: string; fullName: string }[];
  /** Xodim kartochkasidan kelinganda — tanlangan. */
  teacherId: string | null;
  saving: boolean;
  onSave: (b: AdjustBody) => void;
}) {
  const [teacherId, setTeacher] = useState(p.teacherId);
  const [kind, setKind] = useState<'bonus' | 'penalty'>('bonus');
  const [amount, setAmount] = useState<bigint | null>(null);
  const [text, setText] = useState('');
  const note = text.trim();
  useMainButton({
    text: c.save,
    disabled: !teacherId || amount === null || note.length < 3,
    loading: p.saving,
    onClick: () =>
      teacherId &&
      amount !== null &&
      p.onSave({ teacherId, kind, amount: amount.toString(), note }),
  });
  return (
    <Screen narrow title={c.adjustTitle} subtitle={formatPeriod(p.period)}>
      <ChoiceSection
        title={c.kind}
        value={kind}
        options={[
          { value: 'bonus', label: c.kinds.bonus },
          { value: 'penalty', label: c.kinds.penalty },
        ]}
        onChange={setKind}
      />
      <Fields>
        <MoneyInput label={c.amount} value={amount} onChange={setAmount} />
        <TextArea
          label={c.note}
          rows={2}
          maxLength={255}
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
      </Fields>
      {p.teacherId === null && (
        <ChoiceSection
          title={c.who}
          value={teacherId}
          options={p.staff.map((s) => ({ value: s.id, label: s.fullName }))}
          onChange={setTeacher}
        />
      )}
    </Screen>
  );
}

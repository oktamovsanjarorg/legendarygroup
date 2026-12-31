import { ABSENCE_REASON_KINDS, type AbsenceDay, type AbsenceReasonKind } from '@lg/contracts';
import { absenceMessages, absenceReasonText, formatDate, miniappMessages as t } from '@lg/i18n';
import {
  ChildSwitcher,
  type ChildTab,
  InlineButton,
  StateShell,
  TextArea,
  useMainButton,
} from '@lg/ui-tg';
import { CheckCircle2, Circle, CircleCheck } from 'lucide-react';
import { type ReactNode, useState } from 'react';
import { addDays } from '../../data/time.js';

const a = t.absence;
/** Birdaniga shuncha kun koʻrinadi, qolgani — «Keyingi kunlar». */
const DAYS_SHOWN = 3;
const OTHER_MAX = 300;

const dayOnly = (date: string) =>
  formatDate(new Date(`${date}T12:00:00+05:00`), { withYear: false });

/** «Ertaga, 27-dekabr»; bugun/ertadan keyin — faqat sana. */
export function absenceDayTitle(date: string, today: string): string {
  const text = formatDate(new Date(`${date}T12:00:00+05:00`), { withYear: false });
  if (date === today) return a.today.replace('{date}', text);
  if (date === addDays(today, 1)) return a.tomorrow.replace('{date}', text);
  return text;
}

const DAY_CLASS = {
  on: 'border-primary bg-bg',
  off: 'border-transparent bg-bg transition-colors active:bg-surface-alt desk:border-border desk:hover:border-primary/40',
} as const;

function DayOption(p: { day: AbsenceDay; today: string; on: boolean; onPick: () => void }) {
  const Icon = p.on ? CircleCheck : Circle;
  return (
    <button
      type="button"
      role="radio"
      aria-checked={p.on}
      onClick={p.onPick}
      className={`flex min-h-14 w-full items-center gap-3 rounded-xl border-2 px-3 py-2.5 text-left ${DAY_CLASS[p.on ? 'on' : 'off']}`}
    >
      <Icon className={`size-6 shrink-0 ${p.on ? 'text-link' : 'text-text-muted'}`} aria-hidden />
      <span className="flex min-w-0 flex-col">
        <span className="text-lg font-semibold text-text">
          {absenceDayTitle(p.day.date, p.today)}
        </span>
        <span className="break-words text-sm text-text-muted">
          {p.day.lessons.map((l) => `${l.startTime} ${l.groupName}`).join(' · ')}
        </span>
        {p.day.reason && (
          <span className="break-words text-sm text-success">
            {a.said.replace('{reason}', () => p.day.reason ?? '')}
          </span>
        )}
      </span>
    </button>
  );
}

const Label = ({ children }: { children: ReactNode }) => (
  <h2 className="px-1 text-sm font-semibold text-text-muted">{children}</h2>
);

function Days(p: {
  days: readonly AbsenceDay[];
  today: string;
  date: string | null;
  onPick: (date: string) => void;
}) {
  const [all, setAll] = useState(false);
  const shown = all ? p.days : p.days.slice(0, DAYS_SHOWN);
  return (
    <section className="flex flex-col gap-2">
      <Label>{a.day}</Label>
      <div role="radiogroup" aria-label={a.day} className="flex flex-col gap-2">
        {shown.map((d) => (
          <DayOption
            key={d.date}
            day={d}
            today={p.today}
            on={d.date === p.date}
            onPick={() => p.onPick(d.date)}
          />
        ))}
      </div>
      {shown.length < p.days.length && (
        <InlineButton onClick={() => setAll(true)}>{a.moreDays}</InlineButton>
      )}
    </section>
  );
}

function Reasons(p: {
  kind: AbsenceReasonKind | null;
  text: string;
  onKind: (k: AbsenceReasonKind) => void;
  onText: (v: string) => void;
}) {
  return (
    <section className="flex flex-col gap-2">
      <Label>{a.reason}</Label>
      <div role="radiogroup" aria-label={a.reason} className="flex flex-wrap gap-2">
        {ABSENCE_REASON_KINDS.map((k) => (
          <button
            key={k}
            type="button"
            role="radio"
            aria-checked={k === p.kind}
            onClick={() => p.onKind(k)}
            className={`min-h-12 grow rounded-xl border-2 px-4 text-base font-semibold text-text ${DAY_CLASS[k === p.kind ? 'on' : 'off']}`}
          >
            {absenceMessages.kinds[k]}
          </button>
        ))}
      </div>
      {p.kind === 'other' && (
        <TextArea
          label={a.otherReason}
          placeholder={a.reasonPlaceholder}
          rows={2}
          autoFocus
          value={p.text}
          maxLength={OTHER_MAX}
          onChange={(e) => p.onText(e.target.value)}
        />
      )}
    </section>
  );
}

export interface AbsenceForm {
  date: string;
  reason: string;
}

interface Props {
  /** Oʻquvchining oʻzi aytyapti — «Darsga kelolmayman». */
  self?: boolean;
  today: string;
  days: readonly AbsenceDay[];
  childTabs?: readonly ChildTab[];
  selected?: string;
  onSelect?: (childId: string) => void;
  sending?: boolean;
  /** Yuborilgani — tasdiq ekrani. */
  sent?: AbsenceForm;
  onSend: (v: AbsenceForm) => void;
  onAgain?: () => void;
}

function Sent({ sent, today, onAgain }: Pick<Props, 'today' | 'onAgain'> & { sent: AbsenceForm }) {
  return (
    <StateShell
      icon={<CheckCircle2 className="size-10 text-success" aria-hidden />}
      title={a.sent}
      hint={a.sentHint
        .replace('{day}', absenceDayTitle(sent.date, today))
        .replace('{reason}', () => sent.reason)}
    >
      {onAgain && <InlineButton onClick={onAgain}>{a.again}</InlineButton>}
    </StateShell>
  );
}

/** Farzand almashtirgich — faqat bir nechta farzand boʻlsa. */
function Children({ childTabs = [], selected = '', onSelect }: Props) {
  if (childTabs.length < 2 || !onSelect) return null;
  return (
    <ChildSwitcher items={childTabs} selected={selected} onSelect={onSelect} label={a.child} />
  );
}

/** Tanlanmagan boʻlsa (yoki farzand almashdi) — hali aytilmagan eng yaqin dars. */
const pickedDate = (days: readonly AbsenceDay[], date: string | null): string | null => {
  if (days.some((d) => d.date === date)) return date;
  return (days.find((d) => !d.reason) ?? days[0])?.date ?? null;
};

/**
 * MG-08 / M-STU-09 «Darsga kelolmayman» (FR-ATT-7): eng yaqin dars tanlangan holda ochiladi,
 * sabab bir bosishda. Yuborilsa ustoz davomatida oʻzi «Sababli» boʻladi (MT-02).
 */
export function AbsenceView(p: Props) {
  const [picked, setPicked] = useState<string | null>(null);
  const [kind, setKind] = useState<AbsenceReasonKind | null>(null);
  const [text, setText] = useState('');
  const date = pickedDate(p.days, picked);
  const reason =
    kind && (kind !== 'other' || text.trim()) ? absenceReasonText(kind, text.trim()) : '';
  useMainButton({
    text: date ? a.sendFor.replace('{day}', () => dayOnly(date)) : a.send,
    onClick: () => date && reason && p.onSend({ date, reason }),
    disabled: !date || !reason,
    loading: p.sending,
    visible: !p.sent && p.days.length > 0,
  });
  if (p.sent) return <Sent sent={p.sent} today={p.today} onAgain={p.onAgain} />;
  return (
    <main className="flex flex-col gap-4 px-3.5 pt-3 pb-8 desk:@container">
      <header className="px-1">
        <h1 className="text-2xl font-bold text-text">{p.self ? a.titleSelf : a.title}</h1>
        <p className="text-base text-text-muted">{a.hint}</p>
      </header>
      <Children {...p} />
      {p.days.length === 0 ? (
        <p className="rounded-xl bg-bg p-4 text-center text-lg text-text-muted">{a.noDays}</p>
      ) : (
        <div className="flex flex-col gap-4 @2xl:grid @2xl:grid-cols-2 @2xl:items-start @2xl:gap-5">
          <Days days={p.days} today={p.today} date={date} onPick={setPicked} />
          <Reasons kind={kind} text={text} onKind={setKind} onText={setText} />
        </div>
      )}
    </main>
  );
}

import { miniappMessages as t } from '@lg/i18n';
import { type ChipTone, StatusChip } from '@lg/ui-tg';
import { FileText, Pencil, Timer } from 'lucide-react';
import { useState } from 'react';
import { type Answers, countdown, parseQuickEntry } from '../../data/attempt-map.js';
import type { AttemptQuestion } from '@lg/contracts';
import { QuestionCards } from './question-cards.js';
import type { SaveStatus } from '../../data/answer-sheet.js';

const m = t.onlineTest;
const LETTERS = ['a', 'b', 'c', 'd', 'e', 'f'];

const SAVE: Record<SaveStatus, { tone: ChipTone; text: string }> = {
  saved: { tone: 'success', text: m.saved },
  saving: { tone: 'muted', text: m.saving },
  offline: { tone: 'warning', text: m.offline },
  error: { tone: 'danger', text: m.saveError },
};

export interface SheetProps {
  title: string;
  questionCount: number;
  variants: number;
  /** T-280: shu raqamdan boshlab savollar yozma javobli. */
  writtenFrom?: number | null;
  answers: Answers;
  status: SaveStatus;
  /** null — vaqt cheklanmagan. */
  remainingMs: number | null;
  onSet: (patch: Answers) => void;
  /** F-07: savollar ilovada bo'lsa — matn va variantlar; bo'sh — faqat javoblar varag'i. */
  questions?: readonly AttemptQuestion[];
  /** Test fayli biriktirilgan boʻlsa — «Savollarni ochish». */
  onOpenFile?: () => void;
  openingFile?: boolean;
}

/** Tepada: qolgan vaqt, nechta javob va saqlash holati; ostida chiziq (T-610). */
function Header({ title, questionCount, answers, status, remainingMs }: SheetProps) {
  const done = Object.values(answers).filter((v) => v?.trim()).length;
  const low = remainingMs !== null && remainingMs < 5 * 60_000;
  return (
    <header className="sticky top-0 z-10 flex flex-col gap-2 bg-surface px-4.5 pt-3 pb-2">
      <h1 className="sr-only">{title}</h1>
      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
        <span
          className={`mr-auto inline-flex items-center gap-1.5 text-xl font-bold tabular-nums ${low ? 'text-danger' : 'text-text'}`}
        >
          <Timer className="size-5 text-link" aria-hidden />
          <span className="sr-only">{m.timeLeft}</span>
          {remainingMs === null ? m.noLimit : countdown(remainingMs)}
        </span>
        <span className="font-semibold text-text tabular-nums">
          {m.progress.replace('{done}', String(done)).replace('{total}', String(questionCount))}
        </span>
        <StatusChip tone={SAVE[status].tone}>{SAVE[status].text}</StatusChip>
      </div>
      <span aria-hidden className="h-1.5 overflow-hidden rounded-full bg-border">
        <span
          className="block h-full rounded-full bg-primary"
          style={{ width: `${Math.min(100, (done / questionCount) * 100)}%` }}
        />
      </span>
      {status === 'offline' && remainingMs === 0 && (
        <p role="alert" className="text-sm text-danger">
          {m.timeUpOffline}
        </p>
      )}
    </header>
  );
}

function QuickEntry({ questionCount, variants, onSet }: SheetProps) {
  const [text, setText] = useState('');
  const [note, setNote] = useState<string | null>(null);
  const apply = () => {
    const r = parseQuickEntry(text, questionCount, variants);
    onSet(r.answers);
    const n = Object.keys(r.answers).length;
    setNote([m.quickApplied.replace('{n}', String(n)), ...r.errors.map((e) => `✗ ${e}`)].join(' '));
  };
  return (
    <details className="rounded-xl bg-bg px-4 py-2">
      <summary className="cursor-pointer py-1 font-semibold text-text">{m.quickEntry}</summary>
      <p className="text-sm text-text-muted">{m.quickEntryHint}</p>
      <textarea
        aria-label={m.quickEntry}
        className="mt-2 w-full rounded-lg border border-border bg-bg p-2 font-mono text-base text-text"
        rows={2}
        value={text}
        autoCapitalize="none"
        autoCorrect="off"
        onChange={(e) => setText(e.target.value)}
      />
      <div className="mt-1 flex flex-wrap items-center gap-2">
        <button
          type="button"
          className="rounded-lg bg-link px-3 py-1.5 text-sm font-semibold text-bg"
          onClick={apply}
        >
          {m.quickApply}
        </button>
        {note && <span className="min-w-0 break-words text-sm text-text-muted">{note}</span>}
      </div>
    </details>
  );
}

function Navigator({ questionCount, answers }: SheetProps) {
  return (
    <nav aria-label={m.progress} className="flex flex-wrap gap-1.5 px-2">
      {Array.from({ length: questionCount }, (_, i) => i + 1).map((q) => {
        const filled = Boolean(answers[String(q)]?.trim());
        return (
          <a
            key={q}
            href={`#q-${q}`}
            className={`flex size-8 items-center justify-center rounded-md text-sm tabular-nums ${filled ? 'bg-link text-bg' : 'bg-bg text-text-muted'}`}
          >
            {q}
          </a>
        );
      })}
    </nav>
  );
}

function LetterButtons({
  q,
  variants,
  value,
  onSet,
}: {
  q: number;
  variants: number;
  value: string | null;
  onSet: (patch: Answers) => void;
}) {
  return (
    <span className="flex min-w-0 flex-1 flex-wrap gap-1.5">
      {LETTERS.slice(0, variants).map((l) => (
        <button
          key={l}
          type="button"
          aria-pressed={value === l}
          aria-label={`${q}. ${l.toUpperCase()}`}
          onClick={() => onSet({ [String(q)]: value === l ? null : l })}
          className={`size-9 rounded-full border text-base font-semibold uppercase ${value === l ? 'border-link bg-link text-bg' : 'border-border text-text'}`}
        >
          {l}
        </button>
      ))}
    </span>
  );
}

/** Bitta savol: variant tugmalari; tanlanganini qayta bosish — o'chirish. Boshqa javobni yozish ham mumkin. */
export function QuestionRow({
  q,
  variants,
  value,
  onSet,
  written = false,
}: {
  q: number;
  variants: number;
  written?: boolean;
  value: string | null;
  onSet: (patch: Answers) => void;
}) {
  const isLetter = value !== null && LETTERS.slice(0, variants).includes(value);
  const [typing, setTyping] = useState(written || (value !== null && value !== '' && !isLetter));
  const key = String(q);
  return (
    <li
      id={`q-${q}`}
      className="flex scroll-mt-24 items-center gap-2 border-b border-border px-3 py-2 last:border-0"
    >
      <span className="w-7 shrink-0 text-right font-semibold text-text-muted tabular-nums">
        {q}.
      </span>
      {typing ? (
        <input
          aria-label={`${q}. ${m.typeAnswer}`}
          className="h-9 min-w-0 flex-1 rounded-lg border border-border bg-bg px-2 text-base text-text"
          value={value ?? ''}
          maxLength={120}
          onChange={(e) => onSet({ [key]: e.target.value || null })}
        />
      ) : (
        <LetterButtons q={q} variants={variants} value={value} onSet={onSet} />
      )}
      <button
        type="button"
        hidden={written}
        aria-label={typing ? m.clear : m.typeAnswer}
        onClick={() => {
          if (typing) onSet({ [key]: null });
          setTyping(!typing);
        }}
        className="flex size-9 shrink-0 items-center justify-center rounded-full text-text-muted"
      >
        <Pencil className="size-4" aria-hidden />
      </button>
    </li>
  );
}

/** M-STU-07 Javoblar varag'i (BR-45): taymer, N/M, saqlash belgisi, tez kiritish, navigator. */
export function AttemptSheetView(props: SheetProps) {
  return (
    <main className="flex flex-col gap-3 pb-24">
      <Header {...props} />
      <div className="flex flex-col gap-3 px-3.5">
        {props.onOpenFile && (
          <button
            type="button"
            disabled={props.openingFile}
            onClick={props.onOpenFile}
            className="flex min-h-11 items-center gap-2 rounded-xl bg-bg px-4 font-semibold text-link disabled:opacity-60"
          >
            <FileText className="size-5 shrink-0" aria-hidden />
            {m.openFile}
          </button>
        )}
        {props.questions?.length ? (
          <QuestionCards questions={props.questions} answers={props.answers} onSet={props.onSet} />
        ) : (
          <>
            <QuickEntry {...props} />
            <Navigator {...props} />
            <ul className="rounded-xl bg-bg">
              {Array.from({ length: props.questionCount }, (_, i) => i + 1).map((q) => (
                <QuestionRow
                  key={q}
                  q={q}
                  variants={props.variants}
                  written={props.writtenFrom != null && q >= props.writtenFrom}
                  value={props.answers[String(q)] ?? null}
                  onSet={props.onSet}
                />
              ))}
            </ul>
          </>
        )}
      </div>
    </main>
  );
}

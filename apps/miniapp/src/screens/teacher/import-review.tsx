import { miniappMessages as t, scoreText } from '@lg/i18n';
import { Avatar, Section, StatusChip } from '@lg/ui-tg';
import { FileCard, type ReadFileInfo, ReviewHero, ReviewLine, Score } from './import-parts.js';

const x = t.testImport;

/** `ask` — qaror qaytarildi yoki eslab qolingan javob ochildi: yana soʻraladi. */
export type Decision = 'accept' | 'reject' | 'ask';

/** BR-35 moslashtirish natijasi: aniq — mos; noaniq — savol (inson tasdiqlaydi); xato — import qilinmaydi. */
export type ImportRow =
  | {
      row: number;
      kind: 'matched';
      name: string;
      score: number;
      group?: string | undefined;
      /** Avval «Ha, shu bola» deyilgan: bosib tuzatsa boʻladi. */
      remembered?: boolean | undefined;
    }
  | {
      row: number;
      kind: 'fuzzy';
      /** Bazadagi ism. */
      name: string;
      /** Fayldagi ism va kod. */
      raw: string;
      why: string;
      group?: string | undefined;
      score: number;
      decision?: 'accept' | 'reject' | undefined;
    }
  | {
      row: number;
      kind: 'not_found';
      name: string;
      place: string;
      why: string;
      score: number | null;
      archived: boolean;
    }
  | { row: number; kind: 'bad_score'; name: string; place: string; value: string };

/** Boʻlim ostidagi izohlar: boshqa guruhning fayli, sana farqi. */
export interface ImportNotes {
  errors?: string | undefined;
  matched?: string | undefined;
}

export type Decide = (row: number, decision: Decision) => void;

type Fuzzy = Extract<ImportRow, { kind: 'fuzzy' }>;
type Ready = Extract<ImportRow, { kind: 'matched' }> | Fuzzy;
type Skipped = Exclude<ImportRow, { kind: 'matched' }>;

const isPending = (r: ImportRow): r is Fuzzy => r.kind === 'fuzzy' && !r.decision;
const isReady = (r: ImportRow): r is Ready =>
  r.kind === 'matched' || (r.kind === 'fuzzy' && r.decision === 'accept');
const isSkipped = (r: ImportRow): r is Skipped =>
  r.kind === 'not_found' ||
  r.kind === 'bad_score' ||
  (r.kind === 'fuzzy' && r.decision === 'reject');

/** Nechta savol hal qilinmagan va nechta ball saqlanadi. */
export function reviewCounts(rows: readonly ImportRow[]) {
  return { pending: rows.filter(isPending).length, count: rows.filter(isReady).length };
}

const oneDigit = (n: number) => scoreText(Math.round(n * 10) / 10);

function heroCells(rows: readonly ImportRow[]) {
  const ready = rows.filter(isReady);
  const pending = rows.filter(isPending).length;
  const average = ready.reduce((sum, r) => sum + r.score, 0) / (ready.length || 1);
  return [
    { value: String(ready.length), label: x.ready },
    pending > 0
      ? { value: String(pending), label: x.toResolve }
      : { value: ready.length ? oneDigit(average) : '—', label: x.average },
    { value: String(rows.filter(isSkipped).length), label: x.skipped },
  ];
}

/** Excel fayli o'qilgach (FR-GRD-4, BR-35): koʻk karta, fayl, savollar, natijalar va saqlanmaydiganlar. */
export function ImportReview(p: {
  rows: readonly ImportRow[];
  maxScore: number;
  file: ReadFileInfo;
  notes?: ImportNotes | undefined;
  onDecide: Decide;
}) {
  const parts = { maxScore: p.maxScore, onDecide: p.onDecide };
  return (
    <>
      <ReviewHero cells={heroCells(p.rows)} />
      <FileCard {...p.file} />
      <Questions rows={p.rows.filter(isPending)} {...parts} />
      <Results rows={p.rows.filter(isReady)} note={p.notes?.matched} {...parts} />
      <Errors rows={p.rows.filter(isSkipped)} note={p.notes?.errors} {...parts} />
    </>
  );
}

interface Parts {
  maxScore: number;
  onDecide: Decide;
}

function Questions({ rows, maxScore, onDecide }: Parts & { rows: readonly Fuzzy[] }) {
  if (rows.length === 0) return null;
  const button = 'min-h-11 rounded-xl px-2 text-[15px] font-semibold active:opacity-70';
  return (
    <Section title={`${x.review} · ${rows.length}`}>
      {rows.map((r) => (
        <li key={r.row} className="flex flex-col gap-2.5 px-3.5 py-3">
          <span className="flex items-center gap-3">
            <Avatar name={r.name} />
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="text-base leading-snug font-semibold break-words text-text">
                {r.name}
              </span>
              <span className="text-sm break-words text-text-muted">
                {x.fromFile.replace('{raw}', r.raw)}
              </span>
              <span className="text-sm font-medium break-words text-warning">{r.why}</span>
            </span>
            <Score value={r.score} max={maxScore} />
          </span>
          <span className="flex gap-2 pl-14 desk:max-w-md">
            <button
              type="button"
              onClick={() => onDecide(r.row, 'reject')}
              className={`${button} flex-1 bg-surface-alt text-text-muted`}
            >
              {x.reject}
            </button>
            <button
              type="button"
              onClick={() => onDecide(r.row, 'accept')}
              className={`${button} flex-[2] bg-primary/12 text-link`}
            >
              {x.accept}
            </button>
          </span>
        </li>
      ))}
    </Section>
  );
}

const Name = ({ name, hint }: { name: string; hint?: string | undefined }) => (
  <span className="flex min-w-0 flex-1 flex-col">
    <span className="text-base leading-snug font-semibold break-words text-text">{name}</span>
    {hint && <span className="text-sm break-words text-text-muted">{hint}</span>}
  </span>
);

const canUndo = (r: Ready) => r.kind === 'fuzzy' || r.remembered === true;

function Results(p: Parts & { rows: readonly Ready[]; note: string | undefined }) {
  if (p.rows.length === 0) return null;
  const rows = [...p.rows].sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));
  const footer = [p.note, x.updates, rows.some(canUndo) && x.fixHint].filter(Boolean).join(' ');
  return (
    <Section title={`${x.results} · ${rows.length}`} note={x.byScore} footer={footer} columns>
      {rows.map((r) => (
        <ReviewLine key={r.row} onClick={canUndo(r) ? () => p.onDecide(r.row, 'ask') : undefined}>
          <Avatar name={r.name} />
          <Name name={r.name} hint={r.group} />
          <Score value={r.score} max={p.maxScore} />
        </ReviewLine>
      ))}
    </Section>
  );
}

const ball = (n: number) => x.scoreOf.replace('{n}', scoreText(n));

function skippedHint(r: Skipped, maxScore: number): string {
  if (r.kind === 'fuzzy') return `${ball(r.score)} · ${x.rejected}`;
  if (r.kind === 'bad_score') {
    const why = x.badScore.replace('{value}', r.value).replace('{max}', scoreText(maxScore));
    return `${why} · ${r.place}`;
  }
  const why = r.archived ? x.archivedRow : `${r.why} · ${r.place}`;
  return r.score === null ? why : `${ball(r.score)} · ${why}`;
}

function Errors(p: Parts & { rows: readonly Skipped[]; note: string | undefined }) {
  if (p.rows.length === 0) return null;
  return (
    <Section title={`${x.errors} · ${p.rows.length}`} footer={p.note}>
      {p.rows.map((r) => (
        <ReviewLine
          key={r.row}
          onClick={r.kind === 'fuzzy' ? () => p.onDecide(r.row, 'ask') : undefined}
        >
          <Avatar name={r.name} muted />
          <Name name={r.name} hint={skippedHint(r, p.maxScore)} />
          {r.kind === 'not_found' && r.archived && (
            <StatusChip tone="muted">{x.archived}</StatusChip>
          )}
        </ReviewLine>
      ))}
    </Section>
  );
}

import { miniappMessages as t, scoreText } from '@lg/i18n';
import { Avatar, Section, StatusChip } from '@lg/ui-tg';
import { FileCard, type ReadFileInfo, ReviewHero, ReviewLine, Score } from './import-parts.js';

const x = t.testImport;

/** `ask` — qaror qaytarildi yoki eslab qolingan javob ochildi; `pick:<id>` — bir xil ismlidan tanlangan. */
export type Decision = 'accept' | 'reject' | 'ask' | `pick:${string}`;

export interface Candidate {
  id: string;
  name: string;
  code: number;
  group?: string | undefined;
}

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
      /** Faylda boshqacha yozilgan (ism, kod): koʻrsatiladi, bosib tuzatsa boʻladi. */
      raw?: string | undefined;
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
      /** Bir xil ismli bir nechta oʻquvchi: kod ajratmadi. */
      row: number;
      kind: 'choose';
      raw: string;
      score: number;
      candidates: readonly Candidate[];
      /** Tanlangani yoki «Hech biri». */
      decision?: Decision | undefined;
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

/** Boʻlim ostidagi izohlar: sana farqi. */
export interface ImportNotes {
  matched?: string | undefined;
}

export type Decide = (row: number, decision: Decision) => void;

type Fuzzy = Extract<ImportRow, { kind: 'fuzzy' }>;
type Choose = Extract<ImportRow, { kind: 'choose' }>;
type Asked = Fuzzy | Choose;
type Matched = Extract<ImportRow, { kind: 'matched' }>;
type Skipped = Exclude<ImportRow, { kind: 'matched' }>;

/** Saqlanadigan qator: kimga, necha ball va qaysi guruhga. */
export interface Ready {
  row: number;
  name: string;
  score: number;
  group?: string | undefined;
  /** Faylda boshqacha yozilgani. */
  raw?: string | undefined;
  /** Bosib qaytarsa boʻladi. */
  undo: boolean;
}

const chosen = (r: Choose) => r.candidates.find((c) => r.decision === `pick:${c.id}`);

function readyRow(r: Matched | Asked): Ready | null {
  if (r.kind === 'choose') {
    const c = chosen(r);
    return c ? { row: r.row, name: c.name, score: r.score, group: c.group, undo: true } : null;
  }
  if (r.kind === 'fuzzy' && r.decision !== 'accept') return null;
  const raw = r.kind === 'matched' ? r.raw : undefined;
  const undo = r.kind === 'fuzzy' || r.remembered === true || raw !== undefined;
  return { row: r.row, name: r.name, score: r.score, group: r.group, raw, undo };
}

const isPending = (r: ImportRow): r is Asked =>
  (r.kind === 'fuzzy' || r.kind === 'choose') && !r.decision;
const readyRows = (rows: readonly ImportRow[]): Ready[] =>
  rows.flatMap((r) =>
    r.kind === 'not_found' || r.kind === 'bad_score' ? [] : (readyRow(r) ?? []),
  );
const isSkipped = (r: ImportRow): r is Skipped =>
  r.kind === 'not_found' ||
  r.kind === 'bad_score' ||
  ((r.kind === 'fuzzy' || r.kind === 'choose') && r.decision === 'reject');

/** Saqlanadiganlar qaysi guruhga nechtadan tushadi, koʻpidan boshlab. */
export function groupCounts(rows: readonly ImportRow[]) {
  const count = new Map<string, number>();
  for (const r of readyRows(rows)) if (r.group) count.set(r.group, (count.get(r.group) ?? 0) + 1);
  return [...count]
    .map(([name, n]) => ({ name, n }))
    .sort((a, b) => b.n - a.n || a.name.localeCompare(b.name));
}

/** Nechta savol hal qilinmagan va nechta ball saqlanadi. */
export function reviewCounts(rows: readonly ImportRow[]) {
  return { pending: rows.filter(isPending).length, count: readyRows(rows).length };
}

const oneDigit = (n: number) => scoreText(Math.round(n * 10) / 10);

function heroCells(rows: readonly ImportRow[]) {
  const ready = readyRows(rows);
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
      <Groups list={groupCounts(p.rows)} />
      <Questions rows={p.rows.filter(isPending)} {...parts} />
      <Results rows={readyRows(p.rows)} note={p.notes?.matched} {...parts} />
      <Errors rows={p.rows.filter(isSkipped)} {...parts} />
    </>
  );
}

interface Parts {
  maxScore: number;
  onDecide: Decide;
}

/** Bitta guruh boʻlsa sarlavhaning oʻzida yozilgan. */
function Groups({ list }: { list: ReturnType<typeof groupCounts> }) {
  if (list.length < 2) return null;
  return (
    <Section title={x.intoGroups}>
      {list.map((g) => (
        <li key={g.name} className="flex min-h-12 items-center justify-between gap-3 px-3.5 py-2">
          <span className="min-w-0 text-base font-semibold break-words text-text">{g.name}</span>
          <span className="shrink-0 text-[15px] whitespace-nowrap text-text-muted">
            {x.groupTotal.replace('{n}', String(g.n))}
          </span>
        </li>
      ))}
    </Section>
  );
}

/** Titul kodi (1–999) yoki umumiy raqam (10001+). */
const codeText = (n: number) =>
  (n < 1000 ? t.testScores.code : t.testScores.number).replace('{n}', String(n));

const button = 'min-h-11 rounded-xl px-2 text-[15px] font-semibold active:opacity-70';

function SameName({ r, maxScore, onDecide }: Parts & { r: Choose }) {
  return (
    <li className="flex flex-col gap-2.5 px-3.5 py-3">
      <span className="flex items-center gap-3">
        <Avatar name={r.raw} />
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="text-base leading-snug font-semibold break-words text-text">
            {r.raw}
          </span>
          <span className="text-sm font-medium break-words text-warning">
            {x.whySame.replace('{n}', String(r.candidates.length))}
          </span>
        </span>
        <Score value={r.score} max={maxScore} />
      </span>
      <span className="flex flex-col gap-2 pl-14 desk:max-w-md">
        {r.candidates.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => onDecide(r.row, `pick:${c.id}`)}
            className={`${button} flex flex-col items-start bg-primary/12 px-3 py-1.5 text-left text-link`}
          >
            <span className="break-words">{c.group ?? c.name}</span>
            <span className="text-sm font-normal break-words text-text-muted">
              {`${c.name} · ${codeText(c.code)}`}
            </span>
          </button>
        ))}
        <button
          type="button"
          onClick={() => onDecide(r.row, 'reject')}
          className={`${button} bg-surface-alt text-text-muted`}
        >
          {x.noneOfThem}
        </button>
      </span>
    </li>
  );
}

function Questions({ rows, maxScore, onDecide }: Parts & { rows: readonly Asked[] }) {
  if (rows.length === 0) return null;
  return (
    <Section title={`${x.review} · ${rows.length}`}>
      {rows.map((r) =>
        r.kind === 'choose' ? (
          <SameName key={r.row} r={r} maxScore={maxScore} onDecide={onDecide} />
        ) : (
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
        ),
      )}
    </Section>
  );
}

/** `note` — ikkinchi qator: faylda boshqacha yozilgani. */
const Name = (p: { name: string; hint?: string | undefined; note?: string | undefined }) => (
  <span className="flex min-w-0 flex-1 flex-col">
    <span className="text-base leading-snug font-semibold break-words text-text">{p.name}</span>
    {p.hint && <span className="text-sm break-words text-text-muted">{p.hint}</span>}
    {p.note && <span className="text-sm break-words text-text-muted">{p.note}</span>}
  </span>
);

function Results(p: Parts & { rows: readonly Ready[]; note: string | undefined }) {
  if (p.rows.length === 0) return null;
  const rows = [...p.rows].sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));
  const footer = [p.note, x.updates, rows.some((r) => r.undo) && x.fixHint]
    .filter(Boolean)
    .join(' ');
  const many = new Set(rows.map((r) => r.group)).size > 1;
  return (
    <Section title={`${x.results} · ${rows.length}`} note={x.byScore} footer={footer} columns>
      {rows.map((r) => (
        <ReviewLine key={r.row} onClick={r.undo ? () => p.onDecide(r.row, 'ask') : undefined}>
          <Avatar name={r.name} />
          <Name
            name={r.name}
            hint={many ? r.group : undefined}
            note={r.raw && x.fromFile.replace('{raw}', r.raw)}
          />
          <Score value={r.score} max={p.maxScore} />
        </ReviewLine>
      ))}
    </Section>
  );
}

const ball = (n: number) => x.scoreOf.replace('{n}', scoreText(n));

function skippedHint(r: Skipped, maxScore: number): string {
  if (r.kind === 'fuzzy' || r.kind === 'choose') return `${ball(r.score)} · ${x.rejected}`;
  if (r.kind === 'bad_score') {
    const why = x.badScore.replace('{value}', r.value).replace('{max}', scoreText(maxScore));
    return `${why} · ${r.place}`;
  }
  const why = r.archived ? x.archivedRow : `${r.why} · ${r.place}`;
  return r.score === null ? why : `${ball(r.score)} · ${why}`;
}

const skippedName = (r: Skipped) => (r.kind === 'choose' ? r.raw : r.name);

function Errors(p: Parts & { rows: readonly Skipped[] }) {
  if (p.rows.length === 0) return null;
  return (
    <Section title={`${x.errors} · ${p.rows.length}`}>
      {p.rows.map((r) => (
        <ReviewLine
          key={r.row}
          onClick={
            r.kind === 'fuzzy' || r.kind === 'choose' ? () => p.onDecide(r.row, 'ask') : undefined
          }
        >
          <Avatar name={skippedName(r)} muted />
          <Name name={skippedName(r)} hint={skippedHint(r, p.maxScore)} />
          {r.kind === 'not_found' && r.archived && (
            <StatusChip tone="muted">{x.archived}</StatusChip>
          )}
        </ReviewLine>
      ))}
    </Section>
  );
}

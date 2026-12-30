import {
  normalizeChoice,
  parseAnswerRow,
  sectionsFromPoints,
  type VariantOrder,
  variantOrder,
} from '@lg/domain';
import { at, type Grid, type GridCell } from '../grid.js';
import { kindOf, letterOf, type MarkCell, markOf, mostlyKnown, pointsOf } from './cells.js';
import { keyRows, keySheet, variantName } from './key.js';
import type { QuestionLayout } from './layout.js';

/**
 * Har savol natijasi. `marks` — faqat toʻgʻri/notoʻgʻri («1»/«0»; variantlarning kaliti har xil boʻlsa ham shu),
 * `answers` — variant harflari va bitta kalit.
 */
export interface FileQuestions {
  kind: 'marks' | 'answers';
  count: number;
  /** Har savol bali × 1000. */
  points: number[];
  /** `answers`: kalit; faylda topilmasa — `null` (xodimdan soʻraladi). */
  key: string[] | null;
  variants: VariantOrder;
}

export type Answers = (string | null)[];

export interface QuestionTable {
  meta: FileQuestions;
  /** Qator raqami (0 dan) → javoblar; tanilmagan belgi bor qator — belgining oʻzi. */
  rows: Map<number, Answers | { bad: string }>;
}

export interface QuestionInput {
  grids: readonly Grid[];
  grid: Grid;
  layout: QuestionLayout;
  /** Oʻquvchilar qatorlari (0 dan). */
  students: readonly number[];
  variant: number | null;
  score: number | null;
  /** Xodim yozgan yoki boshqa testdan olingan kalit. */
  givenKey: readonly string[] | null;
}

/** Variantlar bor, lekin hammasining kaliti yoʻq: bitta kalit bilan baholash notoʻgʻri boʻlardi. */
export class VariantKeyMissing extends Error {}

interface Raw {
  marks: MarkCell[][] | null;
  letters: (string | null | undefined)[][] | null;
  points: number[];
}

const cellsOf = (i: QuestionInput, cols: readonly number[]): GridCell[][] =>
  i.students.map((r) => cols.map((c) => at(i.grid.rows[r], c)));
const units = (count: number) => Array.from({ length: count }, () => 1000);

function lineLetters(i: QuestionInput, col: number): Raw | null {
  const texts = i.students.map((r) => at(i.grid.rows[r], col).text);
  const count = Math.max(i.givenKey?.length ?? 0, ...texts.map(lengthOf));
  if (count < 1 || count > 200) return null;
  const letters = texts.map((t) => {
    const p = parseAnswerRow(t, count, 6);
    return p.errors.length > 0 ? p.letters.map(() => undefined) : p.letters;
  });
  return { marks: null, letters, points: units(count) };
}

/** Qatordagi javoblar soni: «1a 2b» yozuvida — eng katta raqam, «abcd» da — belgilar soni. */
function lengthOf(text: string): number {
  const nums = [...text.matchAll(/(\d{1,3})\s*[-–.):]?\s*[a-fа-е]/giu)].map((m) => Number(m[1]));
  return nums.length >= 3 ? Math.max(...nums) : text.replace(/[\s,;.|/]+/gu, '').length;
}

/** Skaner eksporti: har savolga tayyor ball ustuni (va belgilangan variant). */
function fromMarks(i: QuestionInput, cols: readonly number[]): Raw | null {
  const cells = cellsOf(i, cols);
  const marks = cells.map((r) => r.map(markOf));
  const points = pointsOf(cells, cols.length);
  if (!points || !mostlyKnown(marks)) return null;
  const options = i.layout.cols.options;
  const letters = options ? cellsOf(i, options).map((r) => r.map(letterOf)) : null;
  return { marks, letters, points };
}

function fromValues(i: QuestionInput, cols: readonly number[]): Raw | null {
  const cells = cellsOf(i, cols);
  const total = (row: readonly GridCell[], n: number) => {
    const want = i.score === null ? null : at(i.grid.rows[i.students[n] ?? 0], i.score).num;
    const sum = row.reduce((a, c) => a + (c.num ?? 0), 0);
    return want !== null && Math.abs(sum - want) < 0.001;
  };
  const kind = kindOf(cells, total);
  if (kind === 'letters')
    return { marks: null, letters: cells.map((r) => r.map(letterOf)), points: units(cols.length) };
  const points = kind && pointsOf(cells, cols.length);
  return points ? { marks: cells.map((r) => r.map(markOf)), letters: null, points } : null;
}

function rawOf(i: QuestionInput): Raw | null {
  const { cols, line } = i.layout;
  if (i.students.length === 0) return null;
  if (line !== null) return lineLetters(i, line);
  if (cols.marks) return fromMarks(i, cols.marks);
  if (cols.options)
    return {
      marks: null,
      letters: cellsOf(i, cols.options).map((r) => r.map(letterOf)),
      points: units(cols.options.length),
    };
  return cols.value ? fromValues(i, cols.value) : null;
}

/** Har qatorning kaliti; umuman topilmasa — `null`. */
function keysOf(i: QuestionInput, count: number): string[][] | null {
  const { key: keyCols } = i.layout.cols;
  if (keyCols) {
    const rows = cellsOf(i, keyCols).map((r) => r.map((c) => normalizeChoice(c.text)));
    if (rows.every((r) => r.every((x) => x !== null))) return rows as string[][];
  }
  const names = i.students.map((r) =>
    i.variant === null ? '' : variantName(at(i.grid.rows[r], i.variant)),
  );
  const byName = keyRows(i.grid, i.layout, { count, variant: i.variant });
  const single = byName.size > 0 ? byName.get('') : keySheet(i.grids, count);
  const common = single ?? (i.givenKey?.length === count ? [...i.givenKey] : null);
  const found = names.map((n) => byName.get(n) ?? common);
  if (found.every((k) => k !== null && k !== undefined)) return found as string[][];
  if (byName.size > 0 || new Set(names).size > 1) throw new VariantKeyMissing();
  return null;
}

const compare = (l: string | null | undefined, key: string | undefined): MarkCell =>
  l === null || l === undefined ? l : l === key ? '1' : '0';

/** Belgilanmagan savol — boʻsh: skaner uni ham 0 ball deb yozadi. */
const blanked = (marks: MarkCell[], letters: Table, r: number): MarkCell[] =>
  marks.map((m, q) => (letters[r]?.[q] === null && m === '0' ? null : m));

function finish(i: QuestionInput, meta: FileQuestions, table: (string | null | undefined)[][]) {
  const cols = i.layout.cols.marks ?? i.layout.cols.value ?? i.layout.cols.options ?? [];
  const rows: QuestionTable['rows'] = new Map();
  i.students.forEach((r, n) => {
    const row = table[n] ?? [];
    const bad = row.findIndex((x) => x === undefined);
    const col = i.layout.line ?? cols[bad] ?? 0;
    rows.set(r, bad >= 0 ? { bad: at(i.grid.rows[r], col).text } : (row as Answers));
  });
  return { meta, rows };
}

/** Variant ustunida har xil yozuv bor-u, kalitlar koʻrinmaydi — savollar tartibi nomaʼlum. */
function variantsOf(i: QuestionInput, keys: string[][] | null): VariantOrder {
  if (keys) return variantOrder(keys);
  const { variant } = i;
  if (variant === null) return 'one';
  return new Set(i.students.map((r) => at(i.grid.rows[r], variant).text)).size > 1
    ? 'unknown'
    : 'one';
}

type Table = (string | null | undefined)[][];

const compareAll = (letters: Table, keys: string[][]): MarkCell[][] =>
  letters.map((r, n) => r.map((l, q) => compare(l, keys[n]?.[q])));

/** Tayyor ballar harflar va kalitga toʻla mosmi (ikki variant belgilangan, qoʻlda tuzatilgan savol — yoʻq). */
const sameMarks = (a: MarkCell[][], b: MarkCell[][]): boolean =>
  a.every((r, n) => r.every((m, q) => (m ?? '0') === (b[n]?.[q] ?? '0')));

/** Harflar va kalitdan natija: kalit bitta va tayyor ballarga mos boʻlsa — harflar, aks holda — 0/1. */
function withLetters(i: QuestionInput, raw: Raw, letters: Table): QuestionTable {
  const base = { count: raw.points.length, points: raw.points };
  const keys = keysOf(i, base.count);
  const variants = variantsOf(i, keys);
  const own = keys && compareAll(letters, keys);
  const marks = raw.marks ?? own;
  if (!marks) return finish(i, { ...base, variants, kind: 'answers', key: null }, letters);
  const key = variants === 'one' ? keys?.[0] : undefined;
  if (key && own && sameMarks(marks, own))
    return finish(i, { ...base, variants, kind: 'answers', key }, letters);
  const table = marks.map((r, n) => blanked(r, letters, n));
  return finish(i, { ...base, variants, kind: 'marks', key: null }, table);
}

/** Har savolga natija jadvali; ustunlar savolga oʻxshamasa — `null` (umumiy ball bilan davom etiladi). */
export function readQuestions(i: QuestionInput): QuestionTable | null {
  const raw = rawOf(i);
  if (!raw || !sectionsFromPoints(raw.points)) return null;
  if (raw.letters) return withLetters(i, raw, raw.letters);
  if (!raw.marks) return null;
  const { points } = raw;
  const meta = { kind: 'marks', count: points.length, points, key: null } as const;
  return finish(i, { ...meta, variants: variantsOf(i, null) }, raw.marks);
}

/** Qator bali (ball × 1000). */
export const milliOf = (answers: Answers, m: FileQuestions): number =>
  answers.reduce((a, x, q) => {
    const right = m.kind === 'marks' ? x === '1' : x !== null && x === m.key?.[q];
    return right ? a + (m.points[q] ?? 0) : a;
  }, 0);

import ExcelJS from 'exceljs';
import { type Columns, type ColumnsError, findColumns, type Known } from './columns.js';
import { type Grid, gridOf } from './grid.js';
import { type ScoreFileError, ScoreFileProblem } from './problem.js';
import type { FileQuestions } from './questions/read.js';
import { rowsOf, type ScoreRow, type SheetRows } from './sheet.js';

export { type ScoreFileError, ScoreFileProblem } from './problem.js';
export type { FileQuestions } from './questions/read.js';
export type { ScoreRow } from './sheet.js';

export interface ScoreFile {
  rows: ScoreRow[];
  /** «Exam» ustunidagi yozuv (hamma qatorda bir xil boʻlsa) — test nomi va koʻpincha sanasi. */
  exam: string | null;
  heading: string | null;
  maxScore: number | null;
  /** Har savol natijasi; `null` — faylda faqat umumiy ball. */
  questions: FileQuestions | null;
  variantKeyMissing: boolean;
  totalMismatch: number;
}

export interface ReadOptions {
  sections: readonly string[];
  /** Test nomi: bir nechta varaq mos kelsa, shu nomdagisi olinadi. */
  title: string;
  known: Known;
  /** Xodim yozgan (yoki boshqa testdan olingan) kalit — faylda kalit boʻlmasa ishlatiladi. */
  key?: readonly string[] | null;
}

const SHEET_STEP = 100_000;
/** Yuklangan fayl kattaligi emas, ochilgani: kichik zip ichida ulkan jadval boʻlmasin. */
const MAX_CELLS = 400_000;

/** Bitta test varaqlarga boʻlinganmi: savollar soni va kaliti bir xil. */
const sameTest = (a: FileQuestions | null, b: FileQuestions | null): boolean =>
  a === b || (a?.kind === b?.kind && a?.count === b?.count && String(a?.key) === String(b?.key));

const overlap = (list: readonly SheetRows[]): boolean => {
  const total = list.reduce((n, s) => n + s.known.size, 0);
  return total === 0 || new Set(list.flatMap((s) => [...s.known])).size < total;
};

/** Har guruh oʻz varagʻida boʻlsa — birga; bitta guruhning bir necha testi boʻlsa — qaysi biri ekani soʻraladi. */
function pickSheets(list: SheetRows[], title: string): SheetRows {
  const useful = list.some((s) => s.known.size > 0) ? list.filter((s) => s.known.size > 0) : list;
  const [first, ...rest] = useful;
  if (!first) throw new ScoreFileProblem('NO_NAMES');
  if (rest.length === 0) return first;
  const named = useful.filter((s) => s.sheet.trim().toLowerCase() === title.trim().toLowerCase());
  if (named[0]) return named[0];
  // «Umumiy» va «Savollar» varaqlari bir xil oʻquvchilar bilan: batafsilrogʻi olinadi.
  const detailed = useful.filter((s) => s.questions);
  if (detailed[0] && detailed.length === 1 && overlap(useful)) return detailed[0];
  if (overlap(useful) || !useful.every((s) => sameTest(s.questions, first.questions)))
    throw new ScoreFileProblem('MANY_SHEETS');
  return {
    ...first,
    totalMismatch: useful.reduce((n, s) => n + s.totalMismatch, 0),
    rows: useful.flatMap((s, i) =>
      s.rows.map((r) => ({ ...r, id: i * SHEET_STEP + r.row, sheet: s.sheet })),
    ),
  };
}

/** Fayldagi koʻrinadigan varaqlar — oddiy jadval holida. */
export async function gridsOf(buffer: Buffer): Promise<Grid[]> {
  const book = new ExcelJS.Workbook();
  try {
    await book.xlsx.load(buffer as never);
  } catch {
    throw new ScoreFileProblem('UNREADABLE');
  }
  const grids = book.worksheets
    .filter((s) => s.state !== 'hidden' && s.state !== 'veryHidden')
    .map(gridOf);
  const cells = grids.reduce((n, g) => n + g.rows.reduce((a, r) => a + r.length, 0), 0);
  if (cells > MAX_CELLS) throw new ScoreFileProblem('UNREADABLE');
  return grids;
}

/** Umumiy ball ham, har savol natijasi ham yoʻq varaq — nima uchunligi. */
const unusable = (s: SheetRows, c: Columns): ScoreFileError | null => {
  if (c.score !== null || s.questions) return null;
  return s.variantKeyMissing ? 'VARIANT_KEYS' : 'NO_SCORE';
};

/** Ishonch kam boʻlgan sabab emas, foydalisi aytiladi. */
const REASONS = ['VARIANT_KEYS', 'MANY_SCORES', 'NO_SCORE'] as const;

export function readGrids(grids: readonly Grid[], o: ReadOptions): ScoreFile {
  const ok: SheetRows[] = [];
  const errors: (ColumnsError | ScoreFileError)[] = [];
  for (const grid of grids) {
    const cols = findColumns(grid, o.sections, o.known);
    if (typeof cols === 'string') {
      errors.push(cols);
      continue;
    }
    const sheet = rowsOf(grid, cols, { grids, known: o.known, key: o.key ?? null });
    const reason = unusable(sheet, cols);
    if (reason) errors.push(reason);
    else ok.push(sheet);
  }
  const filled = ok.filter((s) => s.rows.length > 0);
  if (filled.length === 0)
    throw new ScoreFileProblem(REASONS.find((e) => errors.includes(e)) ?? 'NO_NAMES');
  const { sheet: _sheet, known: _known, ...file } = pickSheets(filled, o.title);
  return file;
}

/**
 * FR-GRD-4: ustozning oʻz Excel fayli ham, namuna ham — ism (yoki kod) va ball ustuni sarlavha va mazmundan topiladi.
 * Bot orqali yuborilgan fayl ham shu yerdan oʻqiladi.
 */
export async function readScoreFile(buffer: Buffer, o: ReadOptions): Promise<ScoreFile> {
  return readGrids(await gridsOf(buffer), o);
}

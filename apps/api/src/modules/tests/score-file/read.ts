import { latinText } from '@lg/domain';
import ExcelJS from 'exceljs';
import { type Columns, type ColumnsError, findColumns, type Known, nameText } from './columns.js';
import { at, type Grid, type GridCell, gridOf, roleOf } from './grid.js';

export interface ScoreRow {
  /** Butun fayl boʻyicha takrorlanmas: 1-varaqda — Exceldagi qator raqami. */
  id: number;
  row: number;
  /** Faqat bir nechta varaq birga oʻqilganda. */
  sheet?: string;
  code: number | null;
  name: string;
  score: GridCell;
  sections: { sectionName: string; cell: GridCell }[];
}

export interface ScoreFile {
  rows: ScoreRow[];
  /** «Exam» ustunidagi yozuv (hamma qatorda bir xil boʻlsa) — test nomi va koʻpincha sanasi. */
  exam: string | null;
}

export type ScoreFileError = ColumnsError | 'UNREADABLE' | 'MANY_SHEETS';

/** Fayldan ball olib boʻlmadi: sababi `code` da, taxmin bilan davom etilmaydi. */
export class ScoreFileProblem extends Error {
  constructor(readonly code: ScoreFileError) {
    super(code);
  }
}

export interface ReadOptions {
  sections: readonly string[];
  /** Test nomi: bir nechta varaq mos kelsa, shu nomdagisi olinadi. */
  title: string;
  known: Known;
}

interface SheetRows {
  sheet: string;
  rows: ScoreRow[];
  exam: string | null;
  /** Roʻyxatdagi oʻquvchilar (ismi yoki kodi mos) — varaq tanlash uchun. */
  known: Set<string>;
}

/** Boʻsh qator izohi, jadval oxiridagi «Jami», «Oʻrtacha» va sahifa oʻrtasida takrorlangan sarlavha. */
const isNotStudent = (name: string, score: GridCell): boolean =>
  score.text === '' ||
  /^(jami|umumiy|ortacha|total|average|itogo)\b/.test(latinText(name)) ||
  (score.num === null && roleOf(name) !== null);

function rowsOf(grid: Grid, c: Columns, known: Known): SheetRows {
  const out: SheetRows = { sheet: grid.name, rows: [], exam: null, known: new Set() };
  const exams = new Set<string>();
  grid.rows.slice(c.from).forEach((cells, i) => {
    const name = nameText(cells, c.name);
    const code = c.code === null ? null : at(cells, c.code).num;
    const score = at(cells, c.score);
    const found = known.name(name) || (code !== null && known.code(code));
    if (!name && code === null) return;
    if (!found && isNotStudent(name, score)) return;
    if (found) out.known.add(name.toLowerCase() || String(code));
    if (c.exam !== null) exams.add(at(cells, c.exam).text);
    const sections = [...c.sections].map(([sectionName, col]) => ({
      sectionName,
      cell: at(cells, col),
    }));
    const row = c.from + i + 1;
    out.rows.push({ id: row, row, code, name, score, sections });
  });
  out.exam = exams.size === 1 ? ([...exams][0] ?? null) : null;
  return out;
}

const SHEET_STEP = 100_000;

/** Har guruh oʻz varagʻida boʻlsa — birga; bitta guruhning bir necha testi boʻlsa — qaysi biri ekani soʻraladi. */
function pickSheets(list: SheetRows[], title: string): SheetRows {
  const useful = list.some((s) => s.known.size > 0) ? list.filter((s) => s.known.size > 0) : list;
  const [first, ...rest] = useful;
  if (!first) throw new ScoreFileProblem('NO_NAMES');
  if (rest.length === 0) return first;
  const named = useful.filter((s) => s.sheet.trim().toLowerCase() === title.trim().toLowerCase());
  if (named[0]) return named[0];
  const total = useful.reduce((n, s) => n + s.known.size, 0);
  if (total === 0 || new Set(useful.flatMap((s) => [...s.known])).size < total)
    throw new ScoreFileProblem('MANY_SHEETS');
  return {
    ...first,
    rows: useful.flatMap((s, i) =>
      s.rows.map((r) => ({ ...r, id: i * SHEET_STEP + r.row, sheet: s.sheet })),
    ),
  };
}

/**
 * FR-GRD-4: ustozning oʻz Excel fayli ham, namuna ham — ism (yoki kod) va ball ustuni sarlavha va mazmundan topiladi.
 * Bot orqali yuborilgan fayl ham shu yerdan oʻqiladi.
 */
export async function readScoreFile(buffer: Buffer, o: ReadOptions): Promise<ScoreFile> {
  const book = new ExcelJS.Workbook();
  try {
    await book.xlsx.load(buffer as never);
  } catch {
    throw new ScoreFileProblem('UNREADABLE');
  }
  const ok: SheetRows[] = [];
  const errors: ColumnsError[] = [];
  for (const sheet of book.worksheets) {
    if (sheet.state === 'hidden' || sheet.state === 'veryHidden') continue;
    const grid = gridOf(sheet);
    const cols = findColumns(grid, o.sections, o.known);
    if (typeof cols === 'string') errors.push(cols);
    else ok.push(rowsOf(grid, cols, o.known));
  }
  const filled = ok.filter((s) => s.rows.length > 0);
  if (filled.length > 0) {
    const { rows, exam } = pickSheets(filled, o.title);
    return { rows, exam };
  }
  const reason = (['MANY_SCORES', 'NO_SCORE'] as const).find((e) => errors.includes(e));
  throw new ScoreFileProblem(reason ?? 'NO_NAMES');
}

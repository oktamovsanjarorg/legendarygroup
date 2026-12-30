import { latinText } from '@lg/domain';
import { type Columns, type Known, nameText } from './columns.js';
import { at, type Grid, type GridCell, roleOf, UNCOMPUTED } from './grid.js';
import { ScoreFileProblem } from './problem.js';
import { keyLabel } from './questions/key.js';
import {
  type Answers,
  type FileQuestions,
  milliOf,
  type QuestionTable,
  readQuestions,
  VariantKeyMissing,
} from './questions/read.js';

export interface ScoreRow {
  /** Butun fayl boʻyicha takrorlanmas: 1-varaqda — Exceldagi qator raqami. */
  id: number;
  row: number;
  /** Faqat bir nechta varaq birga oʻqilganda. */
  sheet?: string;
  code: number | null;
  name: string;
  /** Umumiy ball; har savol natijasi bor faylda — shu javoblardan hisoblangani. */
  score: GridCell;
  sections: { sectionName: string; cell: GridCell }[];
  /** Har savol natijasi (`ScoreFile.questions` boʻlsa). */
  answers?: Answers;
}

export interface SheetRows {
  sheet: string;
  rows: ScoreRow[];
  exam: string | null;
  /** Sarlavha tepasidagi yozuv («Kimyo, dekabr natijalari»). */
  heading: string | null;
  /** Ball ustuni sarlavhasidagi chegara: «Ball (maks. 189)». */
  maxScore: number | null;
  questions: FileQuestions | null;
  /** Har savol natijasi bor, lekin variantlarning kaliti faylda yoʻq — faqat umumiy ball olindi. */
  variantKeyMissing: boolean;
  /** Fayldagi «Jami» savollar yigʻindisiga teng emas (nechta qatorda). */
  totalMismatch: number;
  /** Roʻyxatdagi oʻquvchilar (ismi yoki kodi mos) — varaq tanlash uchun. */
  known: Set<string>;
}

/** Boʻsh qator izohi, jadval oxiridagi «Jami», «Oʻrtacha» va sahifa oʻrtasida takrorlangan sarlavha. */
const isNotStudent = (name: string, score: GridCell | null, blank: boolean): boolean =>
  (score === null || score.text === '' ? blank : false) ||
  /^(jami|umumiy|ortacha|total|average|itogo)\b/.test(latinText(name)) ||
  ((score === null || score.num === null) && roleOf(name) !== null);

const questionCells = (cells: readonly GridCell[], c: Columns): GridCell[] => {
  const q = c.questions;
  if (!q) return [];
  if (q.line !== null) return [at(cells, q.line)];
  return (q.cols.options ?? q.cols.value ?? q.cols.marks ?? []).map((i) => at(cells, i));
};

const HEADING_MAX = 80;

function headingOf(grid: Grid, from: number): string | null {
  const texts = grid.rows
    .slice(0, Math.max(0, from - 1))
    .flatMap((r) => r.filter((c) => c.num === null && c.text.length > 2).slice(0, 1))
    .map((c) => c.text);
  const [first] = texts;
  return first && first.length <= HEADING_MAX ? first : null;
}

function maxOf(grid: Grid, c: Columns): number | null {
  if (c.score === null || c.from === 0) return null;
  const title = at(grid.rows[c.from - 1], c.score).text;
  const m = /(?:maks\w*|max\w*|макс\w*)[^\d]{0,3}(\d{1,3})|\/\s*(\d{1,3})\b/iu.exec(title);
  const n = Number(m?.[1] ?? m?.[2] ?? 0);
  return n > 0 ? n : null;
}

interface Found {
  /** Qator raqamlari (0 dan). */
  students: number[];
  exams: Set<string>;
  known: Set<string>;
}

const identity = (cells: readonly GridCell[], c: Columns) => ({
  name: nameText(cells, c.name),
  code: c.code === null ? null : at(cells, c.code).num,
  score: c.score === null ? null : at(cells, c.score),
});
const isKnown = (known: Known, name: string, code: number | null): boolean =>
  known.name(name) || (code !== null && known.code(code));
const isBlank = (cells: readonly GridCell[], c: Columns): boolean =>
  questionCells(cells, c).every((x) => x.text === '');

function studentsOf(grid: Grid, c: Columns, known: Known): Found {
  const out: Found = { students: [], exams: new Set(), known: new Set() };
  grid.rows.forEach((cells, i) => {
    if (i < c.from || (c.questions && keyLabel(cells) !== null)) return;
    const { name, code, score } = identity(cells, c);
    if (!name && code === null) return;
    const found = isKnown(known, name, code);
    if (!found && isNotStudent(name, score, isBlank(cells, c))) return;
    if (found) out.known.add(name.toLowerCase() || String(code));
    if (c.exam !== null) out.exams.add(at(cells, c.exam).text);
    out.students.push(i);
  });
  return out;
}

function questionsOf(grid: Grid, c: Columns, o: SheetOptions, f: Found) {
  if (!c.questions) return { table: null, variantKeyMissing: false };
  const { variant, score, questions: layout } = c;
  try {
    const input = {
      grids: o.grids,
      grid,
      layout,
      students: f.students,
      variant,
      score,
      givenKey: o.key,
    };
    return { table: readQuestions(input), variantKeyMissing: false };
  } catch (e) {
    if (e instanceof VariantKeyMissing) return { table: null, variantKeyMissing: true };
    throw e;
  }
}

const EMPTY: GridCell = { text: '', num: null };
const cell = (num: number): GridCell => ({ text: String(num), num });

/** Savollardan hisoblangan ball; belgi tanilmasa — belgining oʻzi (son emas), kelmagan boʻlsa — boʻsh. */
function scoreFrom(table: QuestionTable, r: number, total: GridCell): Partial<ScoreRow> {
  const answers = table.rows.get(r);
  if (!answers) return { score: EMPTY };
  if (!Array.isArray(answers)) return { score: { text: answers.bad, num: null } };
  if (total.num === null && answers.every((a) => a === null)) return { score: EMPTY };
  // Kalit hali yoʻq: ball keyin hisoblanadi, qator «ballsiz» deb tushib qolmasin.
  return { score: cell(milliOf(answers, table.meta) / 1000), answers };
}

export interface SheetOptions {
  /** Fayldagi hamma varaq: kalit alohida varaqda boʻlishi mumkin. */
  grids: readonly Grid[];
  known: Known;
  key: readonly string[] | null;
}

function assertComputed(grid: Grid, c: Columns, f: Found) {
  const stale = f.students.some((i) =>
    [...questionCells(grid.rows[i] ?? [], c), at(grid.rows[i], c.score ?? -1)].some(
      (x) => x.text === UNCOMPUTED,
    ),
  );
  if (stale) throw new ScoreFileProblem('FORMULAS');
}

/** Kalit hali yoʻq boʻlsa — solishtirib boʻlmaydi. */
function mismatches(grid: Grid, c: Columns, t: QuestionTable | null, rows: readonly ScoreRow[]) {
  const { score } = c;
  if (score === null || !t || (t.meta.kind === 'answers' && !t.meta.key)) return 0;
  const differs = (r: ScoreRow) => {
    const total = at(grid.rows[r.row - 1], score).num;
    return r.answers && total !== null && total !== r.score.num;
  };
  return rows.filter(differs).length;
}

export function rowsOf(grid: Grid, c: Columns, o: SheetOptions): SheetRows {
  const found = studentsOf(grid, c, o.known);
  assertComputed(grid, c, found);
  const { table, variantKeyMissing } = questionsOf(grid, c, o, found);
  const rows = found.students.map((i): ScoreRow => {
    const cells = grid.rows[i] ?? [];
    const { name, code, score } = identity(cells, c);
    const sections = [...c.sections].map(([sectionName, col]) => ({
      sectionName,
      cell: at(cells, col),
    }));
    const own = table ? scoreFrom(table, i, score ?? EMPTY) : {};
    return { id: i + 1, row: i + 1, code, name, score: score ?? EMPTY, sections, ...own };
  });
  return {
    sheet: grid.name,
    rows,
    exam: found.exams.size === 1 ? ([...found.exams][0] ?? null) : null,
    heading: headingOf(grid, c.from),
    maxScore: maxOf(grid, c),
    questions: table?.meta ?? null,
    variantKeyMissing,
    totalMismatch: mismatches(grid, c, table, rows),
    known: found.known,
  };
}

import { latinText } from '@lg/domain';
import { parseExamDate } from './exam.js';
import { at, type Grid, type GridCell, type Role, roleOf } from './grid.js';
import { keyLabel } from './questions/key.js';
import { findLayout, layoutColumns, type QuestionLayout } from './questions/layout.js';

/** Bazadagi roʻyxat bilan solishtirish: ustun haqiqatan ism yoki koddan iboratmi. */
export interface Known {
  /** Shu ismli oʻquvchi bormi (yozilishi biroz boshqacha boʻlsa ham emas — aniq). */
  name: (raw: string) => boolean;
  code: (code: number) => boolean;
  /** Kod va ism bir odamnikimi; birortasi topilmasa — `null`. */
  agrees: (code: number, name: string) => boolean | null;
}

export interface Columns {
  /** Maʼlumot shu qatordan boshlanadi (0 dan). */
  from: number;
  /** Ism bitta ustunda yoki familiya + ism + otasining ismi. */
  name: number[];
  code: number | null;
  /** `null` — faylda umumiy ball yoʻq, faqat har savol natijasi (`questions`). */
  score: number | null;
  /** Test boʻlimi → ustun. */
  sections: Map<string, number>;
  exam: number | null;
  variant: number | null;
  questions: QuestionLayout | null;
}

type ScoreError = 'NO_SCORE' | 'MANY_SCORES';
export type ColumnsError = 'NO_NAMES' | ScoreError;

interface Header {
  from: number;
  texts: string[];
  roles: (Role | null)[];
}

const HEADER_ROWS = 30;
const IDENTITY: Role[] = ['name', 'surname', 'first', 'code'];

const all = (roles: readonly (Role | null)[], role: Role): number[] =>
  roles.flatMap((r, i) => (r === role ? [i] : []));

/** Eng koʻp ustuni tanilgan qator — sarlavha; ism yoki kod ustuni boʻlmasa, sarlavha yoʻq. */
function headerOf(grid: Grid): Header {
  let best: Header = { from: 0, texts: [], roles: [] };
  let weight = 0;
  grid.rows.slice(0, HEADER_ROWS).forEach((row, i) => {
    const texts = row.map((c) => (c.num === null ? c.text : ''));
    const roles = texts.map(roleOf);
    if (!roles.some((r) => r && IDENTITY.includes(r))) return;
    const n = new Set(roles.filter((r) => r && r !== 'other')).size;
    if (n > weight) [best, weight] = [{ from: i + 1, texts, roles }, n];
  });
  return withSubHeader(grid, best);
}

/** Ikki qavatli sarlavha: «Ball» ostida «Kimyo | Biologiya | Jami». Pastkisi yozilgan boʻlsa — oʻsha hal qiladi. */
function withSubHeader(grid: Grid, h: Header): Header {
  const next = grid.rows[h.from];
  const who = h.roles.findIndex((r) => r && IDENTITY.includes(r));
  if (!next || who < 0 || keyLabel(next) !== null) return h;
  const same = at(next, who).text === '' || at(next, who).text === h.texts[who];
  const words = next.filter((c, i) => c.text && c.text !== h.texts[i]);
  if (!same || words.length === 0 || next.some((c) => c.num !== null)) return h;
  const texts = Array.from({ length: grid.width }, (_, i) => at(next, i).text || h.texts[i] || '');
  return { from: h.from + 1, texts, roles: texts.map(roleOf) };
}

const column = (grid: Grid, from: number, col: number) =>
  grid.rows.slice(from).map((r) => at(r, col));

/** 1, 2, 3 … — tartib raqami: kod deb olinsa, ball boshqa bolaga yozilib qoladi. */
export function isSequence(nums: readonly number[]): boolean {
  const steps = nums.slice(1).filter((n, i) => n - (nums[i] ?? 0) === 1).length;
  return nums.length >= 2 && (nums[0] ?? 0) <= 1 && steps >= (nums.length - 1) * 0.8;
}

export const nameText = (row: readonly GridCell[] | undefined, cols: readonly number[]): string =>
  cols
    .map((c) => at(row, c))
    .filter((c) => c.num === null)
    .map((c) => c.text)
    .join(' ')
    .trim();

/** Sarlavha aytmasa: roʻyxatdagi ismlar qaysi ustunda (yoki yonma-yon ikki ustunda) koʻp uchraydi. */
function nameByContent(grid: Grid, from: number, known: Known): number[] {
  const rows = grid.rows.slice(from);
  const options = Array.from({ length: grid.width }, (_, i) => [[i], [i, i + 1]]).flat();
  let best: number[] = [];
  let hits = 0;
  for (const cols of options) {
    const n = rows.filter((r) => known.name(nameText(r, cols))).length;
    if (n > hits) [best, hits] = [cols, n];
  }
  const filled = rows.filter((r) => nameText(r, best)).length;
  return hits >= Math.max(1, filled / 3) ? best : [];
}

function nameColumns(grid: Grid, h: Header, known: Known): number[] {
  const [full, surname, first, father] = (['name', 'surname', 'first', 'father'] as const).map(
    (r) => all(h.roles, r)[0],
  );
  const parts = [surname, first, father].filter((c) => c !== undefined);
  if (surname !== undefined && first !== undefined) return parts;
  if (full !== undefined) return [full];
  if (surname !== undefined || first !== undefined) return parts;
  return nameByContent(grid, h.from, known);
}

/** Kod ustuni: faqat sarlavhasi «kod» desa. Ketma-ket raqamlar ismlarga mos kelmasa — tartib raqami. */
function codeColumn(grid: Grid, h: Header, name: number[], known: Known): number | null {
  const col = all(h.roles, 'code')[0];
  if (col === undefined) return null;
  const rows = grid.rows.slice(h.from).filter((r) => at(r, col).num !== null);
  if (!isSequence(rows.map((r) => at(r, col).num ?? 0))) return col;
  const checks = rows.map((r) => known.agrees(at(r, col).num ?? 0, nameText(r, name)));
  const yes = checks.filter((x) => x === true).length;
  return yes > 0 && yes >= checks.filter((x) => x === false).length ? col : null;
}

const sameValues = (grid: Grid, from: number, a: number, b: number): boolean =>
  column(grid, from, a).every((c, i) => c.num === (column(grid, from, b)[i]?.num ?? null));

/** Ball ustuni: «Jami/Umumiy» → bitta «Ball/Natija» → sarlavhasiz (yoki sanali) yagona sonli ustun. */
function scoreColumn(
  grid: Grid,
  h: Header,
  taken: readonly (number | null)[],
): number | ScoreError {
  const totals = all(h.roles, 'total');
  const strong = totals.filter((c) => /\bball?|score|mark|point/.test(latinText(h.texts[c] ?? '')));
  for (const list of [strong, totals, all(h.roles, 'ball')]) {
    const [first] = list;
    if (first === undefined) continue;
    return list.every((c) => sameValues(grid, h.from, first, c)) ? first : 'MANY_SCORES';
  }
  const free = Array.from({ length: grid.width }, (_, i) => i).filter((c) => {
    if (taken.includes(c)) return false;
    const title = h.texts[c] ?? '';
    if (title && !parseExamDate(title, '2026-01-01')) return false;
    const nums = column(grid, h.from, c).flatMap((x) => x.num ?? []);
    return nums.length > 0 && !isSequence(nums);
  });
  if (free.length > 1) return 'MANY_SCORES';
  return free[0] ?? 'NO_SCORE';
}

/** Savollar ustunlari ball ustuni deb olinmasin; savollar boʻlsa, «Jami» faqat aniq sarlavhasi bilan olinadi. */
function scoreWith(
  grid: Grid,
  h: Header,
  taken: readonly number[],
  questions: QuestionLayout | null,
): number | null | ScoreError {
  if (!questions) return scoreColumn(grid, h, taken);
  const cols = layoutColumns(questions);
  for (const c of cols) h.roles[c] = 'other';
  const everything = Array.from({ length: grid.width }, (_, i) => i);
  const score = scoreColumn(grid, h, everything);
  return typeof score === 'number' ? score : null;
}

/** Varaqdagi ustunlar; ishonch boʻlmasa — taxmin emas, xato. `sections` — testdagi boʻlim nomlari. */
export function findColumns(
  grid: Grid,
  sections: readonly string[],
  known: Known,
): Columns | ColumnsError {
  const h = headerOf(grid);
  const found = new Map<string, number>();
  for (const name of sections) {
    const key = latinText(name);
    const col = h.texts.findIndex((t) => latinText(t).replace(/ maks \d+$/, '') === key);
    if (key && col >= 0) {
      found.set(name, col);
      h.roles[col] = 'other';
    }
  }
  const name = nameColumns(grid, h, known);
  const code = codeColumn(grid, h, name, known);
  if (name.length === 0 && code === null) return 'NO_NAMES';
  const taken = [...name, ...all(h.roles, 'code'), ...all(h.roles, 'ordinal'), ...found.values()];
  const questions = findLayout(grid, h, name);
  const score = scoreWith(grid, h, taken, questions);
  if (typeof score === 'string') return score;
  return {
    from: questions?.from ?? h.from,
    name,
    code,
    score,
    sections: found,
    exam: all(h.roles, 'exam')[0] ?? null,
    variant: all(h.roles, 'variant')[0] ?? null,
    questions,
  };
}

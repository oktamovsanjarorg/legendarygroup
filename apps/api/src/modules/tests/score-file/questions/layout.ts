import { latinText } from '@lg/domain';
import { at, type Grid, type GridCell, type Role } from '../grid.js';
import { letterOf, markOf } from './cells.js';

type Part = 'value' | 'options' | 'key' | 'marks';

/** Savol ustunlari: `cols.value[0]` — 1-savol ustuni. Skaner eksportida har savolga `options`, `key`, `marks`. */
export interface QuestionLayout {
  /** Maʼlumot shu qatordan boshlanadi (0 dan). */
  from: number;
  cols: Partial<Record<Part, number[]>>;
  /** Hamma javob bitta katakda («abcda…», qogʻoz test shabloni). */
  line: number | null;
}

/** «1», «Q 1», «1-savol», «S1», «Savol 1», «Q 1 Options», «1 Key». */
const LABEL =
  /^(?:(?:q|s|savol|question|vopros) ?)?(\d{1,3})(?: ?(?:q|savol|question|vopros))?(?: (options?|answers?|javob\w*|key|kalit\w*|marks?|ball\w*))?$/;
const MIN = 3;
/** Raqamsiz ustunlar faqat bundan koʻp boʻlsa savol deb olinadi. */
const MIN_BARE = 5;
const MAX = 200;

const partOf = (word: string | undefined): Part => {
  if (!word) return 'value';
  if (/^(key|kalit)/.test(word)) return 'key';
  return /^(mark|ball)/.test(word) ? 'marks' : 'options';
};

/** Sarlavha qatoridagi savol raqamlari; 1 dan boshlab uzluksiz boʻlmasa — savol emas. */
function labelled(row: readonly GridCell[] | undefined): QuestionLayout['cols'] | null {
  const parts = new Map<Part, number[]>();
  row?.forEach((c, i) => {
    const m = LABEL.exec(latinText(c.text));
    const q = Number(m?.[1] ?? 0);
    if (!m || q < 1 || q > MAX) return;
    const list = parts.get(partOf(m[2])) ?? [];
    list[q - 1] ??= i;
    parts.set(partOf(m[2]), list);
  });
  const whole = [...parts].filter(
    ([, l]) =>
      l.length >= MIN && Array.from(l).every((x, i) => x !== undefined && x > (l[i - 1] ?? -1)),
  );
  const count = Math.max(0, ...whole.map(([, l]) => l.length));
  const cols = Object.fromEntries(whole.filter(([, l]) => l.length === count));
  return 'value' in cols || 'marks' in cols || 'options' in cols ? cols : null;
}

/** Savol raqami yozilmagan: ism yonida ketma-ket turgan 0/1 yoki harfli ustunlar. */
function bare(grid: Grid, from: number, roles: readonly (Role | null)[]): number[] | null {
  const rows = grid.rows.slice(from).filter((r) => r.some((c) => c.text !== ''));
  const isAnswer = (c: GridCell) =>
    c.num === null
      ? Boolean(letterOf(c) ?? markOf(c)) || c.text === ''
      : c.num === 0 || c.num === 1;
  const fits = (col: number) => {
    const cells = rows.map((r) => at(r, col));
    return !roles[col] && cells.some((c) => c.text !== '') && cells.every(isAnswer);
  };
  let best: number[] = [];
  let run: number[] = [];
  for (let col = 0; col < grid.width; col++) {
    run = fits(col) ? [...run, col] : [];
    if (run.length > best.length) best = run;
  }
  return best.length >= MIN_BARE && best.length <= MAX ? best : null;
}

const LINE = /^[a-fа-е\d\s,;.)(:_-]{3,}$/iu;

/** «Javoblar» ustuni: har katakda butun qator javob. */
function lineColumn(grid: Grid, from: number, header: readonly GridCell[] | undefined) {
  const col = header?.findIndex((c) => /^(javob|answer|otvet)/.test(latinText(c.text))) ?? -1;
  if (col < 0) return null;
  const cells = grid.rows
    .slice(from)
    .map((r) => at(r, col))
    .filter((c) => c.text !== '');
  const isLine = (c: GridCell) => LINE.test(c.text) && /[a-fа-е]/iu.test(c.text);
  return cells.length > 0 && cells.every(isLine) ? col : null;
}

/** Ikki qavatli sarlavha: «Savollar» ostida 1, 2, 3… Oʻquvchi qatori emas — ism katagi boʻsh yoki sarlavhaniki. */
function subHeader(grid: Grid, from: number, name: readonly number[]) {
  const row = grid.rows[from];
  const free = (col: number) => {
    const { text } = at(row, col);
    return text === '' || (from > 0 && text === at(grid.rows[from - 1], col).text);
  };
  return name.length > 0 && name.every(free) ? labelled(row) : null;
}

/** Faylda har savol natijasi bormi va qayerda; boʻlmasa — `null` (faqat umumiy ball). */
export function findLayout(
  grid: Grid,
  h: { from: number; roles: readonly (Role | null)[] },
  name: readonly number[],
): QuestionLayout | null {
  const header = h.from > 0 ? grid.rows[h.from - 1] : undefined;
  const own = labelled(header);
  if (own) return { from: h.from, cols: own, line: null };
  const below = subHeader(grid, h.from, name);
  if (below) return { from: h.from + 1, cols: below, line: null };
  const line = lineColumn(grid, h.from, header);
  if (line !== null) return { from: h.from, cols: {}, line };
  const value = h.from > 0 ? bare(grid, h.from, h.roles) : null;
  return value && { from: h.from, cols: { value }, line: null };
}

export const layoutColumns = (l: QuestionLayout | null): number[] =>
  l ? [...Object.values(l.cols).flat(), ...(l.line === null ? [] : [l.line])] : [];

import { parseScoreText } from '@lg/contracts';
import { latinText } from '@lg/domain';
import type ExcelJS from 'exceljs';

/** Katak: koʻrinadigan matn va son (formula — natijasi bilan). */
export interface GridCell {
  text: string;
  num: number | null;
}

export interface Grid {
  name: string;
  /** `rows[0]` — Exceldagi 1-qator; boʻsh qatorlar ham bor (qator raqami toʻgʻri chiqsin). */
  rows: GridCell[][];
  width: number;
}

const EMPTY: GridCell = { text: '', num: null };
/** Formula bor, natijasi faylda saqlanmagan (Excel ochmagan dastur yozgan): qiymati nomaʼlum. */
export const UNCOMPUTED = '=?';
/** Kattaroq fayl test natijasi emas: xotira behuda ketmasin. */
const MAX = { cols: 1000, rows: 5000 };

/** Bir necha ustunga birlashtirilgan katak faqat birinchi ustunda; pastga birlashtirilgani — har qatorda. */
function cellOf(cell: ExcelJS.Cell): GridCell {
  if (cell.isMerged && cell.master.fullAddress.col !== cell.fullAddress.col) return EMPTY;
  const v = cell.result ?? cell.value;
  if (cell.formula && cell.result === undefined) return { text: UNCOMPUTED, num: null };
  if (typeof v === 'number') return { text: String(v), num: Math.round(v * 1000) / 1000 };
  if (v === null || v instanceof Date || (typeof v === 'object' && 'error' in v)) return EMPTY;
  const text = String(cell.text ?? '')
    .replace(/\s+/g, ' ')
    .trim();
  return { text, num: parseScoreText(text) };
}

export function gridOf(sheet: ExcelJS.Worksheet): Grid {
  const rows: GridCell[][] = [];
  sheet.eachRow((row, n) => {
    if (n > MAX.rows) return;
    const cells: GridCell[] = [];
    row.eachCell((cell, col) => {
      if (col <= MAX.cols) cells[col - 1] = cellOf(cell);
    });
    rows[n - 1] = Array.from(cells, (c) => c ?? EMPTY);
  });
  const dense = Array.from(rows, (r) => r ?? []);
  return { name: sheet.name, rows: dense, width: Math.max(0, ...dense.map((r) => r.length)) };
}

export const at = (row: readonly GridCell[] | undefined, col: number): GridCell =>
  row?.[col] ?? EMPTY;

type Fixed = 'ordinal' | 'code' | 'name' | 'surname' | 'first' | 'father' | 'total' | 'ball';
export type Role = Fixed | 'exam' | 'variant' | 'other';

/** Tartib muhim: «Toʻgʻri javoblar» va «Q 1 Marks» ball ustuni emas, «Umumiy ball (maks. 189)» — ball. */
const ROLES: [Role, RegExp][] = [
  ['other', /^(q|s|v|savol)? ?\d+\b|\bsavol/],
  ['other', /correct|togri|javob|answer|belgilan|foiz|percent|protsent|\borin|\brank|reyting/],
  ['ordinal', /^(n|no|nr|p p|t r|tr|raqam|nomer|tartib( raqami)?)$/],
  ['code', /\b(kod|kodi|code|roll|titul)\b|^((oquvchi|student|talaba) )?(id|raqami|id raqami)$/],
  ['total', /\b(umumiy|jami|total|itogo|yigindi|yigindisi|hammasi|obshiy)\b/],
  ['ball', /\b(ball|bali|balli|ballar|ballari|score|scores|points?|marks?|natija\w*|results?)\b/],
  ['surname', /^(familiya|familiyasi|familya|surname|last name)$/],
  ['father', /^(otasining ismi|otasi|otchestvo|patronymic|middle name)$/],
  ['first', /^(ism|ismi|imya|first name)$/],
  [
    'name',
    /\b(f i sh|f i o|fish|fio)\b|^f i$|^(full |student )?name$|^(student|uchenik|talaba|oquvchi)/,
  ],
  ['name', /\bism\w*\b.*\b(familiya|sharif)|\bfamiliya\w*\b.*\b(ism|imya)|\bimya familiya/],
  ['variant', /^((exam|imtihon|test) )?(set|variant\w*|versiya)$/],
  ['exam', /^(exam|imtihon|test)( name| nomi)?$/],
];

/** Ustun sarlavhasi nimani bildiradi; tanilmasa — `null`. */
export function roleOf(header: string): Role | null {
  if (/^[№#]/.test(header.trim())) return /ko[dд]/i.test(header) ? 'code' : 'ordinal';
  const text = latinText(header);
  if (!text) return null;
  if (header.includes('%')) return 'other';
  return ROLES.find(([, re]) => re.test(text))?.[0] ?? null;
}

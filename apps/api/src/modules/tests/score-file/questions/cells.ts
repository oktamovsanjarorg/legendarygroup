import { normalizeChoice } from '@lg/domain';
import type { GridCell } from '../grid.js';

/** Toʻgʻri / notoʻgʻri / belgilanmagan; `undefined` — belgi tanilmadi. */
export type MarkCell = '1' | '0' | null | undefined;
/** Variant harfi; ikki variant belgilangan boʻlsa — yozilgani oʻzi («A, C»); `undefined` — tanilmadi. */
export type LetterCell = string | null | undefined;

const RIGHT = /^(\+|✓|✔|✅|☑|ha|togri|true|correct|right)$/u;
const WRONG = /^([-−–—×✗✘❌]|x|х|yoq|notogri|xato|false|wrong|incorrect|[-−]\d+([.,]\d+)?)$/u;
const TWO = /^[a-fа-е](\s*[,;/+&]\s*[a-fа-е])+$/iu;
/** Tutuq belgilari va emoji koʻrinishi belgisi (U+FE0F): «✔️» = «✔». */
const PLAIN = /[ʻʼ'‘’`]|\uFE0F/gu;

const plain = (c: GridCell) => c.text.toLowerCase().replace(PLAIN, '');

export function markOf(c: GridCell): MarkCell {
  if (c.text === '') return null;
  if (c.num !== null) return c.num > 0 ? '1' : '0';
  const text = plain(c);
  if (RIGHT.test(text)) return '1';
  return WRONG.test(text) ? '0' : undefined;
}

export function letterOf(c: GridCell): LetterCell {
  if (/^[-−–_.]?$/u.test(c.text)) return null;
  return normalizeChoice(c.text) ?? (TWO.test(c.text) ? c.text : undefined);
}

/** Tanilmagan belgi shu ulushdan koʻp boʻlsa — bu savol ustunlari emas. */
const UNKNOWN_SHARE = 0.1;

export const mostlyKnown = (rows: readonly (readonly unknown[])[]): boolean => {
  const cells = rows.flat();
  return cells.filter((c) => c === undefined).length <= cells.length * UNKNOWN_SHARE;
};

const positives = (rows: readonly GridCell[][], q: number): Set<number> =>
  new Set(rows.flatMap((r) => ((r[q]?.num ?? 0) > 0 ? [r[q]?.num ?? 0] : [])));

/** Har savolga bitta ball (0 yoki toʻliq). Qisman ball (0, 1, 2…) — `null`: 0/1 jadval emas. */
export function pointsOf(rows: readonly GridCell[][], count: number): number[] | null {
  const seen = Array.from({ length: count }, (_, q) => [...positives(rows, q)]);
  if (seen.some((s) => s.length > 1)) return null;
  const known = seen.flat();
  // Hech kim topmagan savolning bali koʻrinmaydi — eng koʻp uchraydigani olinadi.
  const times = (p: number) => known.filter((x) => x === p).length;
  const usual = known.reduce((best, p) => (times(p) > times(best) ? p : best), known[0] ?? 1);
  return seen.map(([p]) => Math.round((p ?? usual) * 1000));
}

/** 1–4 raqamlari bilan yozilgan variantlar: nol yoʻq va bitta savolda har xil raqam bor. */
function digitLetters(rows: readonly GridCell[][]): boolean {
  const cells = rows.flat().filter((c) => c.text !== '');
  const digits = cells.every((c) => c.num !== null && /^[1-6]$/.test(c.text));
  return digits && (rows[0] ?? []).some((_, q) => positives(rows, q).size > 1);
}

const FEW = 3;

/**
 * Sarlavhasi faqat savol raqami boʻlgan ustunlar: 0/1 (+/−) yoki variant harfi; ikkalasi ham boʻlmasa — `null`.
 * `isTotal` — qator yigʻindisi «Jami» ga teng (unda raqamlar variant emas, ball).
 */
export function kindOf(
  rows: readonly GridCell[][],
  isTotal: (row: readonly GridCell[], i: number) => boolean,
): 'marks' | 'letters' | null {
  const filled = rows.flat().filter((c) => c.text !== '');
  if (filled.length === 0) return null;
  if (digitLetters(rows)) return rows.every(isTotal) ? null : 'letters';
  const letters = rows.map((r) => r.map((c) => (c.num === null ? letterOf(c) : undefined)));
  if (letters.flat().some((l) => l) && mostlyKnown(letters)) return 'letters';
  if (!mostlyKnown(rows.map((r) => r.map(markOf)))) return null;
  const unit = filled.every((c) => c.num === null || c.num <= 1);
  return unit || rows.length >= FEW || rows.every(isTotal) ? 'marks' : null;
}

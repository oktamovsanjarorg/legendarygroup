import type { PDFFont } from 'pdf-lib';
import { type Cell, type Column, cellText, type Sheet } from './export-doc.js';
import { safeText } from './pdf-fonts.js';

/** Jadval shrifti: sig'masa kichrayadi, eng kichigida ham sig'masa — ustunlar bo'linadi. */
export const TABLE_SIZES = [8.5, 8, 7.5, 7, 6.5] as const;
const PAD = 6;
const MIN_COL = 18;
/** Uzun matn ustuni (ism, izoh) bundan kengaymaydi — qolgani «…» bilan qisqaradi. */
const MAX_TEXT_COL = 170;
const MAX_HEADER_LINES = 3;

export interface TablePlan {
  size: number;
  widths: number[];
  /** Har bo'lakdagi ustun indekslari (birinchisidan boshqasida — qotirilganlar takrorlanadi). */
  chunks: number[][];
}

export const textWidth = (font: PDFFont, text: string, size: number): number =>
  font.widthOfTextAtSize(safeText(font, text), size);

/** Matnni kenglikka so'z bo'yicha bo'ladi (sarlavha uchun), ko'pi bilan `max` qator. */
export function wrap(
  font: PDFFont,
  text: string,
  box: { size: number; width: number; max: number },
) {
  const { size, width, max } = box;
  const lines: string[] = [];
  let line = '';
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const next = line ? `${line} ${word}` : word;
    if (line && textWidth(font, next, size) > width) {
      lines.push(line);
      line = word;
    } else line = next;
  }
  if (line) lines.push(line);
  if (lines.length <= max) return lines;
  const head = lines.slice(0, max);
  head[max - 1] = fit(font, `${head[max - 1]} ${lines.slice(max).join(' ')}`, size, width);
  return head;
}

/** Sig'magan matn «…» bilan qisqaradi. */
export function fit(font: PDFFont, text: string, size: number, width: number): string {
  let out = safeText(font, text);
  if (font.widthOfTextAtSize(out, size) <= width) return out;
  while (out.length > 1 && font.widthOfTextAtSize(`${out}…`, size) > width) out = out.slice(0, -1);
  return `${out.trimEnd()}…`;
}

/** Sarlavha uchun kerakli kenglik: eng uzun so'z yoki 3 qatorga bo'lingandagi qator. */
function headerWidth(font: PDFFont, label: string, size: number): number {
  const words = label.split(/\s+/);
  const longest = Math.max(...words.map((w) => textWidth(font, w, size)));
  return Math.max(longest, textWidth(font, label, size) / MAX_HEADER_LINES);
}

function naturalWidths(sheet: Sheet, fonts: { regular: PDFFont; bold: PDFFont }, size: number) {
  const all: Cell[][] = [...sheet.rows, ...(sheet.total ? [sheet.total] : [])];
  return sheet.columns.map((col: Column, i) => {
    let w = headerWidth(fonts.bold, col.label, size);
    for (const row of all) w = Math.max(w, textWidth(fonts.bold, cellText(row[i], col.kind), size));
    const cap = (col.kind ?? 'text') === 'text' ? MAX_TEXT_COL : Number.POSITIVE_INFINITY;
    return Math.max(MIN_COL, Math.min(cap, w) + PAD);
  });
}

/**
 * Ortib qolgan joy: avval matn ustunlari (ism, mavzu) tabiiy chegarasigacha, qolgani hamma
 * ustunga mutanosib — jadval sahifa kengligida, lekin bitta ustun «yoyilib» ketmaydi.
 */
function spread(widths: number[], cols: Column[], available: number): number[] {
  let extra = available - widths.reduce((a, b) => a + b, 0);
  const out = widths.map((w, i) => {
    if ((cols[i]?.kind ?? 'text') !== 'text' || extra <= 0) return w;
    const add = Math.min(extra, Math.max(0, MAX_TEXT_COL * 0.6 - w));
    extra -= add;
    return w + add;
  });
  const sum = out.reduce((a, b) => a + b, 0);
  return out.map((w) => w + (extra * w) / sum);
}

/** Qotirilgan ustunlar + qolganlari kenglikka sig'guncha — bo'laklar. */
function chunkColumns(widths: number[], fixed: number, available: number): number[][] {
  const head = widths.slice(0, fixed).map((_, i) => i);
  const headW = widths.slice(0, fixed).reduce((a, b) => a + b, 0);
  const chunks: number[][] = [];
  let cur: number[] = [];
  let used = headW;
  for (let i = fixed; i < widths.length; i++) {
    const w = widths[i] ?? 0;
    if (cur.length > 0 && used + w > available) {
      chunks.push([...head, ...cur]);
      cur = [];
      used = headW;
    }
    cur.push(i);
    used += w;
  }
  if (cur.length > 0 || chunks.length === 0) chunks.push([...head, ...cur]);
  return chunks;
}

export function planTable(
  sheet: Sheet,
  fonts: { regular: PDFFont; bold: PDFFont },
  available: number,
): TablePlan {
  for (const size of TABLE_SIZES) {
    const natural = naturalWidths(sheet, fonts, size);
    if (natural.reduce((a, b) => a + b, 0) <= available)
      return {
        size,
        widths: spread(natural, sheet.columns, available),
        chunks: [natural.map((_, i) => i)],
      };
  }
  const size = TABLE_SIZES[TABLE_SIZES.length - 1] ?? 6.5;
  const widths = naturalWidths(sheet, fonts, size);
  const fixed = Math.min(sheet.fixed ?? 1, sheet.columns.length - 1);
  return { size, widths, chunks: chunkColumns(widths, Math.max(0, fixed), available) };
}

export { MAX_HEADER_LINES };

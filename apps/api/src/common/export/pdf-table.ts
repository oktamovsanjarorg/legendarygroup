import { reportMessages as t } from '@lg/i18n';
import { type Color, type PDFDocument, type PDFFont, type PDFPage, rgb } from 'pdf-lib';
import {
  alignOf,
  type Cell,
  cellText,
  isRich,
  type Sheet,
  type Tone,
  toneOf,
} from './export-doc.js';
import { type PdfFonts, safeText } from './pdf-fonts.js';
import { fit, MAX_HEADER_LINES, type TablePlan, textWidth, wrap } from './pdf-layout.js';

/** PDF jadvali (T-210): sahifa yozuvchisi, ranglar, sarlavha va qatorlar. */
export const MARGIN = 32;
export const FOOTER = 24;

export const INK = rgb(0.13, 0.15, 0.19);
export const MUTED = rgb(0.45, 0.48, 0.53);
export const GRID = rgb(0.84, 0.86, 0.89);
export const HEAD_FILL = rgb(0.16, 0.27, 0.45);
export const ZEBRA = rgb(0.965, 0.972, 0.982);
const WHITE = rgb(1, 1, 1);

export const TONES: Record<Tone, { fill?: Color; ink: Color }> = {
  good: { fill: rgb(0.87, 0.95, 0.89), ink: rgb(0.08, 0.42, 0.2) },
  warn: { fill: rgb(1, 0.95, 0.8), ink: rgb(0.52, 0.37, 0) },
  bad: { fill: rgb(0.99, 0.88, 0.88), ink: rgb(0.68, 0.1, 0.1) },
  muted: { ink: MUTED },
  accent: { fill: rgb(0.88, 0.93, 1), ink: rgb(0.1, 0.3, 0.64) },
};

/** Sahifaga yozuvchi: joy tugasa yangi sahifa ochadi. */
export class Writer {
  page!: PDFPage;
  y = 0;
  constructor(
    readonly doc: PDFDocument,
    readonly fonts: PdfFonts,
    readonly size: [number, number],
  ) {
    this.newPage();
  }

  get width(): number {
    return this.size[0] - 2 * MARGIN;
  }

  newPage(): void {
    this.page = this.doc.addPage(this.size);
    this.y = this.size[1] - MARGIN;
  }

  /** `h` balandlik sig'maydimi — yangi sahifa; ochilgan bo'lsa `true`. */
  ensure(h: number): boolean {
    if (this.y - h >= MARGIN + FOOTER) return false;
    this.newPage();
    return true;
  }

  text(s: string, o: { x: number; y: number; size: number; font?: PDFFont; color?: Color }) {
    const font = o.font ?? this.fonts.regular;
    this.page.drawText(safeText(font, s), {
      x: o.x,
      y: o.y,
      size: o.size,
      font,
      color: o.color ?? INK,
    });
  }
}

interface RowStyle {
  font: PDFFont;
  fill?: Color;
  ink: Color;
}

/** Matnning x koordinatasi: ustun ichida tekislash. */
export function alignedX(align: 'left' | 'right' | 'center', x: number, width: number, tw: number) {
  if (align === 'left') return x + 3;
  return align === 'right' ? x + width - 3 - tw : x + (width - tw) / 2;
}

type CellBox = RowStyle & { sheet: Sheet; h: number; x: number; width: number; size: number };

function drawCell(w: Writer, cell: Cell | undefined, i: number, b: CellBox): void {
  const tone = toneOf(cell);
  const style = tone ? TONES[tone] : undefined;
  const fill = style?.fill ?? b.fill;
  if (fill)
    w.page.drawRectangle({ x: b.x, y: w.y - b.h, width: b.width, height: b.h, color: fill });
  const kind = b.sheet.columns[i]?.kind;
  const font = cell !== undefined && isRich(cell) && cell.bold ? w.fonts.bold : b.font;
  const text = fit(font, cellText(cell, kind), b.size, b.width - 6);
  const tw = font.widthOfTextAtSize(text, b.size);
  w.text(text, {
    x: alignedX(alignOf(kind), b.x, b.width, tw),
    y: w.y - b.h / 2 - b.size * 0.35,
    size: b.size,
    font,
    color: style?.ink ?? b.ink,
  });
}

function drawCells(
  w: Writer,
  plan: TablePlan,
  row: { cols: number[]; cells: readonly Cell[] },
  s: RowStyle & { sheet: Sheet; h: number },
) {
  let x = MARGIN;
  for (const i of row.cols) {
    const width = plan.widths[i] ?? 0;
    drawCell(w, row.cells[i], i, { ...s, x, width, size: plan.size });
    x += width;
  }
  w.page.drawLine({
    start: { x: MARGIN, y: w.y - s.h },
    end: { x, y: w.y - s.h },
    thickness: 0.4,
    color: GRID,
  });
  w.y -= s.h;
}

function drawHead(w: Writer, sheet: Sheet, plan: TablePlan, cols: number[]): void {
  const lines = cols.map((i) =>
    wrap(w.fonts.bold, sheet.columns[i]?.label ?? '', {
      size: plan.size,
      width: (plan.widths[i] ?? 0) - 6,
      max: MAX_HEADER_LINES,
    }),
  );
  const lh = plan.size * 1.18;
  const h = Math.max(...lines.map((l) => l.length)) * lh + 8;
  w.ensure(h + plan.size * 2.2);
  const total = cols.reduce((a, i) => a + (plan.widths[i] ?? 0), 0);
  w.page.drawRectangle({ x: MARGIN, y: w.y - h, width: total, height: h, color: HEAD_FILL });
  let x = MARGIN;
  cols.forEach((i, k) => {
    const width = plan.widths[i] ?? 0;
    const align = alignOf(sheet.columns[i]?.kind);
    (lines[k] ?? []).forEach((line, j) => {
      const tw = textWidth(w.fonts.bold, line, plan.size);
      w.text(line, {
        x: alignedX(align, x, width, tw),
        y: w.y - 4 - lh * (j + 1) + 2,
        size: plan.size,
        font: w.fonts.bold,
        color: WHITE,
      });
    });
    x += width;
  });
  w.y -= h;
}

export function drawTable(w: Writer, sheet: Sheet, plan: TablePlan, cols: number[]): void {
  const h = plan.size * 2.2;
  drawHead(w, sheet, plan, cols);
  const rows: readonly Cell[][] = sheet.rows.length > 0 ? sheet.rows : [[t.empty]];
  rows.forEach((row, r) => {
    if (w.ensure(h)) drawHead(w, sheet, plan, cols);
    const fill = r % 2 === 1 ? ZEBRA : undefined;
    drawCells(w, plan, { cols, cells: row }, { sheet, h, font: w.fonts.regular, fill, ink: INK });
  });
  if (sheet.total) {
    if (w.ensure(h)) drawHead(w, sheet, plan, cols);
    drawCells(
      w,
      plan,
      { cols, cells: sheet.total },
      { sheet, h, font: w.fonts.bold, fill: ZEBRA, ink: INK },
    );
  }
}

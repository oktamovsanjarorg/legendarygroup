import { reportMessages as t } from '@lg/i18n';
import { PDFDocument } from 'pdf-lib';
import type { ExportContext, ExportDoc, Kpi, LegendItem, Sheet } from './export-doc.js';
import { embedFonts, type PdfFonts, safeText } from './pdf-fonts.js';
import { fit, planTable, textWidth, wrap } from './pdf-layout.js';
import {
  drawTable,
  GRID,
  HEAD_FILL,
  INK,
  MARGIN,
  MUTED,
  TONES,
  Writer,
  ZEBRA,
} from './pdf-table.js';

const PORTRAIT: [number, number] = [595.28, 841.89];
const LANDSCAPE: [number, number] = [841.89, 595.28];

function drawHeader(w: Writer, doc: ExportDoc, ctx: ExportContext): void {
  w.text(ctx.org, { x: MARGIN, y: w.y - 8, size: 8.5, color: MUTED });
  w.text(fit(w.fonts.bold, doc.title, 16, w.width), {
    x: MARGIN,
    y: w.y - 28,
    size: 16,
    font: w.fonts.bold,
  });
  w.text(fit(w.fonts.regular, doc.subtitle, 9.5, w.width), {
    x: MARGIN,
    y: w.y - 43,
    size: 9.5,
    color: MUTED,
  });
  const lineY = w.y - 52;
  w.page.drawLine({
    start: { x: MARGIN, y: lineY },
    end: { x: MARGIN + w.width, y: lineY },
    thickness: 1.2,
    color: HEAD_FILL,
  });
  w.y = lineY - 14;
}

function drawKpis(w: Writer, kpis: readonly Kpi[]): void {
  const perRow = Math.min(4, kpis.length);
  const gap = 8;
  const tileW = (w.width - gap * (perRow - 1)) / perRow;
  const tileH = 42;
  kpis.forEach((k, i) => {
    const col = i % perRow;
    if (col === 0) {
      if (i > 0) w.y -= tileH + gap;
      w.ensure(tileH);
    }
    const x = MARGIN + col * (tileW + gap);
    const tone = k.tone ? TONES[k.tone] : undefined;
    w.page.drawRectangle({
      x,
      y: w.y - tileH,
      width: tileW,
      height: tileH,
      color: tone?.fill ?? ZEBRA,
      borderColor: GRID,
      borderWidth: 0.6,
    });
    w.text(fit(w.fonts.regular, k.label, 7.5, tileW - 12), {
      x: x + 6,
      y: w.y - 13,
      size: 7.5,
      color: MUTED,
    });
    const value = fit(w.fonts.bold, k.value, 13, tileW - 12);
    w.text(value, { x: x + 6, y: w.y - 32, size: 13, font: w.fonts.bold, color: tone?.ink ?? INK });
  });
  w.y -= tileH + 16;
}

function drawNote(w: Writer, text: string): void {
  for (const line of wrap(w.fonts.regular, text, { size: 7.5, width: w.width, max: 20 })) {
    w.ensure(11);
    w.text(line, { x: MARGIN, y: w.y - 9, size: 7.5, color: MUTED });
    w.y -= 11;
  }
}

function drawSheet(w: Writer, sheet: Sheet, titled: boolean): void {
  const plan = planTable(sheet, w.fonts, w.width);
  plan.chunks.forEach((cols, k) => {
    const title = (sheet.title ?? sheet.name) + (k > 0 ? ` ${t.export.continued}` : '');
    if (titled || k > 0) {
      w.ensure(40);
      w.text(fit(w.fonts.bold, title, 11, w.width), {
        x: MARGIN,
        y: w.y - 11,
        size: 11,
        font: w.fonts.bold,
      });
      w.y -= 18;
    }
    drawTable(w, sheet, plan, cols);
    w.y -= 10;
  });
  if (sheet.note) drawNote(w, sheet.note);
  w.y -= 8;
}

function drawLegend(w: Writer, items: readonly LegendItem[]): void {
  w.ensure(24);
  w.text(t.export.legend, { x: MARGIN, y: w.y - 9, size: 8, font: w.fonts.bold });
  let x = MARGIN + textWidth(w.fonts.bold, t.export.legend, 8) + 8;
  for (const item of items) {
    const label = `${item.mark} — ${item.label}`;
    const tw = textWidth(w.fonts.regular, label, 8) + 10;
    if (x + tw > MARGIN + w.width) {
      w.y -= 13;
      w.ensure(13);
      x = MARGIN;
    }
    const tone = item.tone ? TONES[item.tone] : undefined;
    if (tone?.fill)
      w.page.drawRectangle({ x: x - 2, y: w.y - 12, width: tw - 4, height: 12, color: tone.fill });
    w.text(label, { x, y: w.y - 9, size: 8, color: tone?.ink ?? INK });
    x += tw + 4;
  }
  w.y -= 18;
}

function drawFooters(doc: PDFDocument, fonts: PdfFonts, ctx: ExportContext): void {
  const pages = doc.getPages();
  pages.forEach((page, i) => {
    const { width } = page.getSize();
    const left = `${ctx.org} · ${t.export.generated.replace('{date}', ctx.generatedAt)}`;
    const right = t.export.page
      .replace('{n}', String(i + 1))
      .replace('{total}', String(pages.length));
    const y = MARGIN - 14;
    page.drawLine({
      start: { x: MARGIN, y: y + 10 },
      end: { x: width - MARGIN, y: y + 10 },
      thickness: 0.4,
      color: GRID,
    });
    page.drawText(safeText(fonts.regular, left), {
      x: MARGIN,
      y,
      size: 7,
      font: fonts.regular,
      color: MUTED,
    });
    const rw = textWidth(fonts.regular, right, 7);
    page.drawText(safeText(fonts.regular, right), {
      x: width - MARGIN - rw,
      y,
      size: 7,
      font: fonts.regular,
      color: MUTED,
    });
  });
}

/** Ustunlar ko'p yoki keng bo'lsa — albom. */
function orientation(doc: ExportDoc, fonts: PdfFonts): [number, number] {
  if (doc.orientation === 'portrait') return PORTRAIT;
  if (doc.orientation === 'landscape') return LANDSCAPE;
  const width = PORTRAIT[0] - 2 * MARGIN;
  const tight = doc.sheets.some((s) => {
    const plan = planTable(s, fonts, width);
    return plan.chunks.length > 1 || plan.size < 7.5;
  });
  return tight ? LANDSCAPE : PORTRAIT;
}

/** Eksport hujjati → PDF (T-210). */
export async function renderPdf(input: ExportDoc, ctx: ExportContext): Promise<Buffer> {
  const doc = await PDFDocument.create();
  doc.setTitle(input.title);
  doc.setAuthor(ctx.org);
  doc.setCreator(ctx.org);
  const fonts = await embedFonts(doc);
  const w = new Writer(doc, fonts, orientation(input, fonts));
  drawHeader(w, input, ctx);
  if (input.kpis && input.kpis.length > 0) drawKpis(w, input.kpis);
  const titled = input.sheets.length > 1 || input.sheets.some((s) => s.title !== undefined);
  for (const sheet of input.sheets) drawSheet(w, sheet, titled);
  if (input.legend && input.legend.length > 0) drawLegend(w, input.legend);
  drawFooters(doc, fonts, ctx);
  return Buffer.from(await doc.save());
}

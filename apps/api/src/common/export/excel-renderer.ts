import { reportMessages as t } from '@lg/i18n';
import ExcelJS from 'exceljs';
import {
  alignOf,
  type Cell,
  cellText,
  type Column,
  type ExportContext,
  type ExportDoc,
  isRich,
  type Sheet,
  type Tone,
  valueOf,
} from './export-doc.js';

/** Excel rangi (ARGB). */
const FILLS: Partial<Record<Tone, string>> = {
  good: 'FFDDF2E3',
  warn: 'FFFFF2CC',
  bad: 'FFFCE1E1',
  accent: 'FFE0ECFF',
};
const INKS: Record<Tone, string> = {
  good: 'FF146B33',
  warn: 'FF845E00',
  bad: 'FFAD1A1A',
  muted: 'FF737A87',
  accent: 'FF1A4DA3',
};
const HEAD_FILL = 'FF294573';
const HEADER_ROW = 4;

const NUM_FMT: Partial<Record<NonNullable<Column['kind']>, string>> = {
  money: '#,##0',
  int: '0',
  decimal: '0.0',
  percent: '0.0%',
};

/** Excel varag'i nomi: taqiqlangan belgisiz, ≤ 31, takrorlanmaydi. */
function sheetName(name: string, used: Set<string>): string {
  const base =
    name
      .replace(/[[\]:*?/\\]/g, ' ')
      .trim()
      .slice(0, 28) || 'Varaq';
  let out = base;
  for (let n = 2; used.has(out.toLowerCase()); n++) out = `${base} ${n}`;
  used.add(out.toLowerCase());
  return out;
}

/** Excel'da son son bo'lib qoladi (jamlash, filtr, grafik ishlaydi). */
function excelValue(cell: Cell | undefined, kind: Column['kind']): string | number | null {
  const v = valueOf(cell);
  if (v === null) return null;
  if (typeof v === 'bigint') return Number(v);
  if (typeof v === 'number') return kind === 'percent' ? v / 100 : v;
  return v;
}

function styleCell(target: ExcelJS.Cell, cell: Cell | undefined, col: Column | undefined): void {
  const fmt = col?.kind ? NUM_FMT[col.kind] : undefined;
  if (fmt && typeof valueOf(cell) !== 'string') target.numFmt = fmt;
  target.alignment = { horizontal: alignOf(col?.kind), vertical: 'middle' };
  if (cell === undefined || !isRich(cell)) return;
  const tone = cell.tone;
  const fill = tone ? FILLS[tone] : undefined;
  if (fill) target.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: fill } };
  target.font = { bold: cell.bold ?? false, color: tone ? { argb: INKS[tone] } : undefined };
}

function widthOf(sheet: Sheet, i: number): number {
  const col = sheet.columns[i];
  const longest = Math.max(
    ...(col?.label.split(/\s+/).map((w) => w.length) ?? [4]),
    ...sheet.rows.map((r) => cellText(r[i], col?.kind).length),
  );
  return Math.min(45, Math.max(6, longest + 2));
}

function writeHeader(ws: ExcelJS.Worksheet, sheet: Sheet, doc: ExportDoc): void {
  ws.getCell(1, 1).value = sheet.title ?? doc.title;
  ws.getCell(1, 1).font = { bold: true, size: 14 };
  ws.getCell(2, 1).value = doc.subtitle;
  ws.getCell(2, 1).font = { color: { argb: INKS.muted } };
  const head = ws.getRow(HEADER_ROW);
  sheet.columns.forEach((c, i) => {
    const cell = head.getCell(i + 1);
    cell.value = c.label;
    cell.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: HEAD_FILL } };
    cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
  });
  head.height = 32;
}

function writeRow(ws: ExcelJS.Worksheet, sheet: Sheet, cells: readonly Cell[], bold = false) {
  const row = ws.addRow(sheet.columns.map((c, i) => excelValue(cells[i], c.kind)));
  sheet.columns.forEach((c, i) => styleCell(row.getCell(i + 1), cells[i], c));
  if (bold) row.font = { bold: true };
  return row;
}

function writeSheet(wb: ExcelJS.Workbook, sheet: Sheet, doc: ExportDoc, used: Set<string>) {
  const ws = wb.addWorksheet(sheetName(sheet.name, used), {
    views: [{ state: 'frozen', xSplit: sheet.fixed ?? 0, ySplit: HEADER_ROW }],
    pageSetup: { orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0 },
  });
  writeHeader(ws, sheet, doc);
  for (const r of sheet.rows) writeRow(ws, sheet, r);
  if (sheet.rows.length === 0) ws.addRow([t.empty]);
  if (sheet.total) {
    const total = writeRow(ws, sheet, sheet.total, true);
    total.eachCell((c) => (c.border = { top: { style: 'thin' } }));
  }
  const last = HEADER_ROW + Math.max(1, sheet.rows.length);
  if (sheet.rows.length > 0)
    ws.autoFilter = {
      from: { row: HEADER_ROW, column: 1 },
      to: { row: last, column: sheet.columns.length },
    };
  sheet.columns.forEach((_, i) => (ws.getColumn(i + 1).width = widthOf(sheet, i)));
  if (sheet.note) {
    ws.addRow([]);
    ws.addRow([sheet.note]).font = { italic: true, color: { argb: INKS.muted } };
  }
}

/** «Xulosa» varag'i: asosiy ko'rsatkichlar va belgilar izohi. */
function writeSummary(wb: ExcelJS.Workbook, doc: ExportDoc, used: Set<string>): void {
  if (!doc.kpis?.length && !doc.legend?.length) return;
  const ws = wb.addWorksheet(sheetName(t.export.summary, used));
  ws.addRow([doc.title]).font = { bold: true, size: 14 };
  ws.addRow([doc.subtitle]).font = { color: { argb: INKS.muted } };
  ws.addRow([]);
  for (const k of doc.kpis ?? []) {
    const row = ws.addRow([k.label, k.value]);
    row.getCell(2).font = { bold: true, color: k.tone ? { argb: INKS[k.tone] } : undefined };
  }
  if (doc.legend?.length) {
    ws.addRow([]);
    ws.addRow([t.export.legend]).font = { bold: true };
    for (const l of doc.legend) ws.addRow([l.mark, l.label]);
  }
  ws.getColumn(1).width = 34;
  ws.getColumn(2).width = 28;
}

/** Eksport hujjati → Excel (T-210): har jadval alohida varaq, birinchisi — xulosa. */
export async function renderExcel(doc: ExportDoc, ctx: ExportContext): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = ctx.org;
  wb.created = ctx.now;
  wb.title = doc.title;
  const used = new Set<string>();
  writeSummary(wb, doc, used);
  for (const sheet of doc.sheets) writeSheet(wb, sheet, doc, used);
  return Buffer.from(await wb.xlsx.writeBuffer());
}

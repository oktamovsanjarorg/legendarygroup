import type { ParentDigestReport } from '@lg/contracts';
import { formatYmd, scoreText } from '@lg/i18n';
import { PDFDocument, type PDFFont, type PDFPage, rgb, StandardFonts } from 'pdf-lib';
import { decimalText } from '../../common/export/export-doc.js';
import { pdfText } from '../../common/pdf/pdf-text.js';
import { attendanceText, oralText, paymentText } from './parent-digest-text.js';

const A4: [number, number] = [595.28, 841.89];
const LEFT = 50;
const VALUE_X = 260;
const BOTTOM = 50;
const TITLES = { weekly: 'HAFTALIK HISOBOT', monthly: 'OYLIK HISOBOT' } as const;

/** Shrift emoji'ni chizmaydi — belgi olinadi («✅ Toʻlangan» → «To'langan»). */
const plain = (s: string): string =>
  pdfText(s.replace(/\p{Extended_Pictographic}\uFE0F?\s*/gu, ''));

/** Matnni `width` ga sigʻadigan qatorlarga boʻladi; uzun soʻz ham chetdan chiqmaydi. */
export function wrapText(text: string, font: PDFFont, size: number, width: number): string[] {
  const lines: string[] = [];
  let current = '';
  const fits = (s: string) => font.widthOfTextAtSize(s, size) <= width;
  for (const word of text.split(/\s+/).filter(Boolean)) {
    if (fits(current ? `${current} ${word}` : word)) {
      current = current ? `${current} ${word}` : word;
      continue;
    }
    if (current) lines.push(current);
    current = '';
    for (const ch of word) {
      if (!fits(current + ch)) {
        lines.push(current);
        current = '';
      }
      current += ch;
    }
  }
  return current ? [...lines, current] : lines;
}

/** Yuqoridan pastga yozadi; joy tugasa — yangi bet. */
class Writer {
  private page: PDFPage;
  private y = A4[1] - 50;

  constructor(private readonly doc: PDFDocument) {
    this.page = doc.addPage(A4);
  }

  text(text: string, opts: { font: PDFFont; size: number; x?: number; gap?: number }): void {
    const { font, size, x = LEFT, gap = size * 0.8 } = opts;
    for (const row of wrapText(plain(text), font, size, A4[0] - x - LEFT)) {
      if (this.y < BOTTOM) {
        this.page = this.doc.addPage(A4);
        this.y = A4[1] - 50;
      }
      this.page.drawText(row, { x, y: this.y, size, font, color: rgb(0.1, 0.1, 0.15) });
      this.y -= size * 1.4;
    }
    this.y -= gap;
  }

  /** Yorliq chapda, qiymat oʻngda — bir qatorda. */
  row(label: string, value: string, fonts: { bold: PDFFont; regular: PDFFont }): void {
    const top = this.y;
    this.text(label, { font: fonts.bold, size: 11, gap: 0 });
    if (this.y < top) this.y = top;
    this.text(value, { font: fonts.regular, size: 11, x: VALUE_X });
  }
}

export const metrics = (r: ParentDigestReport): [string, string | null][] => [
  ['Davomat:', attendanceText(r)],
  // Baho yo'q yoki o'rtacha 0 — qator chiqmaydi (ota-onaga «0 ball» ketmaydi).
  ['Uy vazifasi:', r.averageGrade ? `${decimalText(r.averageGrade)} ball` : null],
  ['Faollik:', r.activityGrade ? `${decimalText(r.activityGrade)} ball` : null],
  ['Savol-javob:', oralText(r) || null],
  ...r.testResults.map((t): [string, string] => [
    'Test:',
    `${t.title} — ${scoreText(t.score)}/${scoreText(t.maxScore)}`,
  ]),
  // Oylik hisobotda toʻlov yoʻq (ota-onaga xabardagidek).
  [
    'Toʻlov holati:',
    r.periodType === 'weekly' && r.paymentStatus ? paymentText(r.paymentStatus) : null,
  ],
];

/** Oylikda — faqat oxirgi izoh (`comments` yangisidan boshlanadi), haftalikda — hammasi. */
export const commentLines = (r: ParentDigestReport): { title: string; lines: string[] } =>
  r.periodType === 'monthly'
    ? { title: 'Ustoz izohi:', lines: r.comments.slice(0, 1) }
    : { title: 'Ustoz izohlari:', lines: r.comments.map((c) => `- ${c}`) };

/** Haftalik/oylik hisobot PDF'i (FR-RPT-3). */
export async function digestPdf(report: ParentDigestReport): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const fonts = {
    bold: await doc.embedFont(StandardFonts.HelveticaBold),
    regular: await doc.embedFont(StandardFonts.Helvetica),
  };
  const w = new Writer(doc);
  w.text(`LEGENDARY GROUP — ${TITLES[report.periodType]}`, { font: fonts.bold, size: 18 });
  w.text(`Oʻquvchi: ${report.studentName}`, { font: fonts.bold, size: 13, gap: 4 });
  w.text(`Davr: ${formatYmd(report.periodFrom)} – ${formatYmd(report.periodTo)}`, {
    font: fonts.regular,
    size: 10,
    gap: 20,
  });
  for (const [label, value] of metrics(report)) if (value) w.row(label, value, fonts);
  // Maʼlumoti yoʻq qator chiqmaydi (FR-RPT-2) — izoh ham.
  const notes = commentLines(report);
  if (notes.lines.length > 0) w.text(notes.title, { font: fonts.bold, size: 12, gap: 6 });
  for (const c of notes.lines) w.text(c, { font: fonts.regular, size: 10, gap: 4 });
  return doc.save();
}

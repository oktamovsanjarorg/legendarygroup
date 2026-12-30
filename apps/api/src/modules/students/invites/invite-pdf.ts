import { PDFDocument, type PDFFont, type PDFPage, rgb, StandardFonts } from 'pdf-lib';
import QRCode from 'qrcode';
import { pdfText } from '../../../common/pdf/pdf-text.js';

const COLS = 2;
const ROWS = 3;
const PAGE = { w: 595, h: 842 };
const CELL = { w: 260, h: 240, gap: 15 };

export interface InviteCard {
  name: string;
  /** QR ostidagi izoh: kim va qancha vaqtda skanerlaydi. */
  hint: string;
  url: string;
}

interface Fonts {
  bold: PDFFont;
  reg: PDFFont;
}

async function drawCard(
  { doc, page, f }: { doc: PDFDocument; page: PDFPage; f: Fonts },
  card: InviteCard,
  /** Betdagi oʻrni (0–5). */
  k: number,
) {
  const x = 30 + (k % COLS) * (CELL.w + CELL.gap);
  const y = PAGE.h - 60 - (Math.floor(k / COLS) + 1) * (CELL.h + CELL.gap) + CELL.gap;
  page.drawRectangle({
    x,
    y,
    width: CELL.w,
    height: CELL.h,
    borderColor: rgb(0.75, 0.75, 0.75),
    borderWidth: 1,
  });
  const qr = await doc.embedPng(await qrPng(card.url, 360));
  page.drawImage(qr, { x: x + 55, y: y + 58, width: 150, height: 150 });
  page.drawText(pdfText(card.name).slice(0, 34), { x: x + 12, y: y + 38, size: 12, font: f.bold });
  page.drawText(pdfText(card.hint), { x: x + 12, y: y + 18, size: 9, font: f.reg });
}

const qrPng = (url: string, width: number): Promise<Buffer> =>
  QRCode.toBuffer(url, { type: 'png', width, margin: 1 });

const fontsOf = async (doc: PDFDocument): Promise<Fonts> => ({
  bold: await doc.embedFont(StandardFonts.HelveticaBold),
  reg: await doc.embedFont(StandardFonts.Helvetica),
});

/** Qirqib tarqatiladigan varaq: har kishiga bitta karta, betda 6 ta. */
export async function cardsPdf(title: string, cards: readonly InviteCard[]): Promise<Buffer> {
  const doc = await PDFDocument.create();
  const fonts = await fontsOf(doc);
  const perPage = COLS * ROWS;
  for (let i = 0; i < cards.length; i += perPage) {
    const page = doc.addPage([PAGE.w, PAGE.h]);
    page.drawText(pdfText(title), { x: 40, y: PAGE.h - 36, size: 14, font: fonts.bold });
    for (const [k, card] of cards.slice(i, i + perPage).entries())
      await drawCard({ doc, page, f: fonts }, card, k);
  }
  return Buffer.from(await doc.save());
}

function centered(page: PDFPage, text: string, p: { y: number; size: number; font: PDFFont }) {
  const safe = pdfText(text);
  // Uzun nom betdan chiqmasin
  const size = Math.min(p.size, (p.size * (PAGE.w - 80)) / p.font.widthOfTextAtSize(safe, p.size));
  const x = (PAGE.w - p.font.widthOfTextAtSize(safe, size)) / 2;
  page.drawText(safe, { x, y: p.y, size, font: p.font });
}

/** Bitta katta QR — devorga yoki doskaga (guruh) yoki qoʻlga beriladi (bitta oʻquvchi). */
export async function posterPdf(card: InviteCard): Promise<Buffer> {
  const doc = await PDFDocument.create();
  const { bold, reg } = await fontsOf(doc);
  const page = doc.addPage([PAGE.w, PAGE.h]);
  centered(page, card.name, { y: PAGE.h - 110, size: 30, font: bold });
  const side = 400;
  page.drawImage(await doc.embedPng(await qrPng(card.url, 1000)), {
    x: (PAGE.w - side) / 2,
    y: 270,
    width: side,
    height: side,
  });
  centered(page, card.hint, { y: 225, size: 16, font: reg });
  return Buffer.from(await doc.save());
}

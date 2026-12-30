import { PDFDocument, type PDFFont, type PDFPage, rgb } from 'pdf-lib';
import QRCode from 'qrcode';
import { embedFonts, type PdfFonts, safeText } from '../../../common/export/pdf-fonts.js';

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

/** Matn kartaga sigʻmasa — shrift kichrayadi (kesilmaydi). */
function fitted(
  page: PDFPage,
  text: string,
  p: { x: number; y: number; size: number; font: PDFFont },
): void {
  const safe = safeText(p.font, text);
  const size = Math.min(p.size, (p.size * (CELL.w - 24)) / p.font.widthOfTextAtSize(safe, p.size));
  page.drawText(safe, { x: p.x, y: p.y, size, font: p.font });
}

async function drawCard(
  { doc, page, f }: { doc: PDFDocument; page: PDFPage; f: PdfFonts },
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
  fitted(page, card.name, { x: x + 12, y: y + 38, size: 12, font: f.bold });
  fitted(page, card.hint, { x: x + 12, y: y + 18, size: 9, font: f.regular });
}

const qrPng = (url: string, width: number): Promise<Buffer> =>
  QRCode.toBuffer(url, { type: 'png', width, margin: 1 });

/** Qirqib tarqatiladigan varaq: har kishiga bitta karta, betda 6 ta. */
export async function cardsPdf(title: string, cards: readonly InviteCard[]): Promise<Buffer> {
  const doc = await PDFDocument.create();
  const fonts = await embedFonts(doc);
  const perPage = COLS * ROWS;
  for (let i = 0; i < cards.length; i += perPage) {
    const page = doc.addPage([PAGE.w, PAGE.h]);
    page.drawText(safeText(fonts.bold, title), {
      x: 40,
      y: PAGE.h - 36,
      size: 14,
      font: fonts.bold,
    });
    for (const [k, card] of cards.slice(i, i + perPage).entries())
      await drawCard({ doc, page, f: fonts }, card, k);
  }
  return Buffer.from(await doc.save());
}

import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import fontkit from '@pdf-lib/fontkit';
import type { PDFDocument, PDFFont } from 'pdf-lib';

/**
 * Unicode shrift (T-210): standart Helvetica faqat WinAnsi — «oʻ», «gʻ», kirill ism va «✓»
 * chiqmasdi (`pdfText` soddalashtirardi). DejaVu Sans Condensed — tor, jadvalga sig'adi,
 * o'zbek lotin (U+02BB), kirill va belgilar bor. Litsenziya: Bitstream Vera (erkin).
 */
const require = createRequire(import.meta.url);

const FILES = {
  regular: 'dejavu-fonts-ttf/ttf/DejaVuSansCondensed.ttf',
  bold: 'dejavu-fonts-ttf/ttf/DejaVuSansCondensed-Bold.ttf',
} as const;

let cache: Promise<{ regular: Uint8Array; bold: Uint8Array }> | undefined;

/** Shrift baytlari bir marta o'qiladi (jarayon davomida keshda). */
function loadBytes() {
  cache ??= Promise.all([
    readFile(require.resolve(FILES.regular)),
    readFile(require.resolve(FILES.bold)),
  ]).then(([regular, bold]) => ({ regular, bold }));
  return cache;
}

export interface PdfFonts {
  regular: PDFFont;
  bold: PDFFont;
}

/** Hujjatga shrift: faqat ishlatilgan glif'lar (subset) — fayl kichik qoladi. */
export async function embedFonts(doc: PDFDocument): Promise<PdfFonts> {
  doc.registerFontkit(fontkit);
  const bytes = await loadBytes();
  const [regular, bold] = await Promise.all([
    doc.embedFont(bytes.regular, { subset: true }),
    doc.embedFont(bytes.bold, { subset: true }),
  ]);
  return { regular, bold };
}

/** Matn shriftda bo'lmagan belgisiz (emoji va h.k. `?` emas — tashlab yuboriladi). */
const charsets = new WeakMap<PDFFont, Set<number>>();

export function safeText(font: PDFFont, text: string): string {
  let set = charsets.get(font);
  if (!set) {
    set = new Set(font.getCharacterSet());
    charsets.set(font, set);
  }
  let out = '';
  for (const ch of text.replace(/[\r\n\t]+/g, ' ')) {
    const code = ch.codePointAt(0) ?? 0;
    if (set.has(code) || ch === ' ') out += ch;
  }
  return out;
}

import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import fontkit, { type Font } from '@pdf-lib/fontkit';
import QRCode from 'qrcode';
import sharp from 'sharp';
import type { InviteCard } from './invite-pdf.js';

const require = createRequire(import.meta.url);
/** QR tomoni ~1000 px dan katta chiqadi — Telegram kichraytirgandan keyin ham kamera oʻqiydi. */
const WIDTH = 1280;
const TEXT_W = WIDTH - 120;

/**
 * Matn shrift chiziqlari bilan chiziladi: serverda (Docker) tizim shrifti yoʻq, SVG `<text>`
 * boʻsh katak boʻlib chiqardi. DejaVu — «oʻ», «gʻ», «ʼ» va kirill bor.
 */
let fonts: Promise<{ bold: Font; regular: Font }> | undefined;
const loadFont = async (file: string): Promise<Font> =>
  fontkit.create(await readFile(require.resolve(`dejavu-fonts-ttf/ttf/${file}`))) as Font;
const loadFonts = () =>
  (fonts ??= Promise.all([loadFont('DejaVuSans-Bold.ttf'), loadFont('DejaVuSans.ttf')]).then(
    ([bold, regular]) => ({ bold, regular }),
  ));

interface Style {
  font: Font;
  size: number;
}

const widthOf = ({ font, size }: Style, text: string): number =>
  (font.layout(text).advanceWidth * size) / font.unitsPerEm;

/** Soʻzlar boʻyicha qatorlarga boʻlish; bitta soʻz sigʻmasa, oʻzi alohida qatorda qoladi. */
function wrap(style: Style, text: string): string[] {
  const lines: string[] = [];
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const last = lines.at(-1);
    if (last !== undefined && widthOf(style, `${last} ${word}`) <= TEXT_W)
      lines[lines.length - 1] = `${last} ${word}`;
    else lines.push(word);
  }
  return lines;
}

/** Uzun nom: avval qatorlarga boʻlinadi, sigʻmasa shrift kichrayadi (hech narsa kesilmaydi). */
function fit(font: Font, text: string, size: number): { style: Style; lines: string[] } {
  const style = { font, size };
  const lines = wrap(style, text);
  if (size <= 24 || (lines.length <= 3 && lines.every((l) => widthOf(style, l) <= TEXT_W)))
    return { style, lines };
  return fit(font, text, size - 4);
}

/** Bitta qator, oʻrtada; `baseline` — SVG koordinatasi. Shriftda yoʻq belgi (emoji) tashlanadi. */
function line({ font, size }: Style, text: string, baseline: number): string {
  const run = font.layout(text);
  const scale = size / font.unitsPerEm;
  let x = (WIDTH - run.advanceWidth * scale) / 2;
  return run.glyphs
    .map((glyph, i) => {
      const at = `translate(${x.toFixed(2)} ${baseline}) scale(${scale} ${-scale})`;
      x += (run.positions[i]?.xAdvance ?? 0) * scale;
      return `<path transform="${at}" d="${glyph.path.toSVG()}"/>`;
    })
    .join('');
}

const known = (font: Font, text: string): string =>
  [...text].filter((c) => font.hasGlyphForCodePoint(c.codePointAt(0) ?? 0)).join('');

function qrSvg(url: string, top: number): { svg: string; bottom: number } {
  const { modules } = QRCode.create(url, { errorCorrectionLevel: 'M' });
  // Ikki yonida kamida 4 modul oq joy (QR standarti)
  const cell = Math.floor(WIDTH / (modules.size + 8));
  const side = cell * modules.size;
  const left = Math.floor((WIDTH - side) / 2);
  let d = '';
  for (let row = 0; row < modules.size; row++)
    for (let col = 0; col < modules.size; col++)
      if (modules.get(row, col))
        d += `M${left + col * cell} ${top + row * cell}h${cell}v${cell}h-${cell}z`;
  return { svg: `<path d="${d}" shape-rendering="crispEdges"/>`, bottom: top + side };
}

/** Bitta katta QR rasm (PNG): nomi, QR, yoʻriqnoma va muddati — oq fonda. */
export async function qrImage(card: InviteCard): Promise<Buffer> {
  const { bold, regular } = await loadFonts();
  const title = fit(bold, known(bold, card.name), 64);
  // Muddat («(… gacha)») oʻz qatorida — oʻrtasidan boʻlinmaydi
  const hints = card.hint.split(/ (?=\()/).map((h) => fit(regular, known(regular, h), 48));
  const parts: string[] = [];
  let y = 40;
  const write = ({ style, lines }: typeof title) => {
    for (const text of lines) {
      y += Math.round(style.size * 1.3);
      parts.push(line(style, text, y));
    }
  };
  write(title);
  const qr = qrSvg(card.url, y + 110);
  parts.push(qr.svg);
  y = qr.bottom + 70;
  hints.forEach(write);
  const height = y + 60;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${height}"><rect width="100%" height="100%" fill="#fff"/><g fill="#000">${parts.join('')}</g></svg>`;
  return sharp(Buffer.from(svg)).flatten({ background: '#fff' }).png().toBuffer();
}

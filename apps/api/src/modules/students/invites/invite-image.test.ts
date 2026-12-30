import jsqr from 'jsqr';
import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import { qrImage } from './invite-image.js';
import { cardsFile } from './qr-delivery.js';

// jsqr turlari CJS: NodeNext default importni modul deb koʻradi
const jsQR = jsqr as unknown as typeof jsqr.default;

const URL = 'https://t.me/legendary_group_bot?start=gr_Ab3dEf6hIj9kLm2nOp5qRs8tUv1wXy4z';
const LONG = 'Abdugʻaniyev Muhammadaliʼxon Oʻtkirjon oʻgʻli — 9-A matematika chuqurlashtirilgan';

/** Telegram `sendPhoto`dagi kabi: uzun tomoni 1280 gacha kichrayib, JPEG boʻladi. */
async function read(png: Buffer, max: number): Promise<string | undefined> {
  const jpeg = await sharp(png)
    .resize({ width: max, height: max, fit: 'inside', withoutEnlargement: true })
    .jpeg({ quality: 75 })
    .toBuffer();
  const { data, info } = await sharp(jpeg)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  return jsQR(new Uint8ClampedArray(data), info.width, info.height)?.data;
}

describe('T-581: bitta QR — rasm', () => {
  it('PNG, oq fonda; siqilgandan keyin ham QR oʻqiladi (uzun nom bilan)', async () => {
    for (const name of ['Vali', LONG]) {
      const png = await qrImage({ name, url: URL, hint: 'Telefon kamerasini shu rasmga tuting' });
      const meta = await sharp(png).metadata();
      expect(meta.format).toBe('png');
      expect(meta.width).toBe(1280);
      // Telegram: tomonlar nisbati va oʻlcham chegarasi
      expect(meta.height!).toBeLessThan(2400);
      const corner = await sharp(png).extract({ left: 0, top: 0, width: 1, height: 1 }).raw();
      expect([...(await corner.toBuffer())].slice(0, 3)).toEqual([255, 255, 255]);
      expect(await read(png, 1280)).toBe(URL);
      expect(await read(png, 640)).toBe(URL);
    }
  });

  it('nomdagi harflar chiziladi: nom boshqa boʻlsa, rasm boshqa', async () => {
    const image = (name: string) => qrImage({ name, url: URL, hint: 'x' });
    expect((await image('Oʻgʻil')).equals(await image('Ogil'))).toBe(false);
  });
});

describe('T-581: kartalar — PDF', () => {
  it('fayl nomi va yozuvi tushunarli; nomdagi yoʻl belgisi olinadi', () => {
    const file = cardsFile(Buffer.from(''), '9-A matematika', 24);
    expect(file.type).toBe('document');
    expect(file.fileName).toBe('9-A matematika, QR kartalar.pdf');
    expect(file.caption).toBe('QR kartalar: 9-A matematika, 24 ta. Chop etib, qirqib tarqating.');
    expect(cardsFile(Buffer.from(''), '7/B: "A"', 1).fileName).toBe('7 B A, QR kartalar.pdf');
  });
});

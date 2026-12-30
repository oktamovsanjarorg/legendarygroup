import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * T-558, Sanjar qoidasi: «havola bor joyda QR ham boʻladi». Bot havolasi faqat QR'li panel orqali
 * koʻrsatiladi: yangi ekran uni oddiy matn yoki yalangʻoch «ulashish» bilan chiqarsa — test yiqiladi.
 */
const ROOTS = { miniapp: 'src', web: '../web/src' };
/** Havolani koʻrsatadigan yoki yuboradigan kod belgilari. */
const LINK = /t\.me\/share|botUrl|guardian-invite`?|self-invite|\/invite`/;
const QR = /InvitePanel|BotInvite|BotLink|LinkQr/;
/** Faqat maʼlumot oladigan yoki uzatadigan fayllar — oʻzi hech narsa chizmaydi. */
const DATA_ONLY = [
  'src/data/invites.ts',
  'src/data/staff-settings.ts',
  '../web/src/routes/wizard/use-setup.ts',
];

const files = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const path = join(dir, e.name);
    if (e.isDirectory()) return files(path);
    return /\.tsx?$/.test(e.name) && !/test|stories|mock/.test(e.name) ? [path] : [];
  });

describe('T-558: havola bor joyda QR ham bor', () => {
  it.each(Object.entries(ROOTS))('%s', (_name, root) => {
    const bare = files(root).filter((path) => {
      const code = readFileSync(path, 'utf8');
      return LINK.test(code) && !QR.test(code) && !DATA_ONLY.includes(path);
    });
    expect(bare).toEqual([]);
  });
});

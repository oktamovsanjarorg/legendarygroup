import { describe, expect, it } from 'vitest';
import { isHushed, sendAtOf } from './night.js';

/** Toshkent vaqti (UTC+5). */
const at = (s: string) => new Date(`${s}:00+05:00`);
const sent = (night: string | undefined, now: string, sendAt?: string) =>
  sendAtOf(
    { ...(night ? { night } : {}), ...(sendAt ? { sendAt: at(sendAt).toISOString() } : {}) },
    at(now),
  )?.toISOString() ?? null;
const iso = (s: string) => at(s).toISOString();

describe('BR-31a: test natijasi va eʼlon tunda 08:00 gacha kutadi', () => {
  it.each([
    ['2026-12-30T21:59', null],
    ['2026-12-30T22:00', '2026-12-31T08:00'],
    ['2026-12-31T07:59', '2026-12-31T08:00'],
    ['2026-12-31T08:00', null],
    // Yil almashadigan kecha: ikkala tomoni.
    ['2026-12-31T23:30', '2027-01-01T08:00'],
    ['2027-01-01T00:00', '2027-01-01T08:00'],
    ['2027-01-01T07:59', '2027-01-01T08:00'],
  ])('%s → %s', (now, expected) => {
    expect(sent('defer', now)).toBe(expected && iso(expected));
  });

  it('ovozsiz va belgisiz xabar kutmaydi', () => {
    expect(sent('silent', '2026-12-31T23:30')).toBeNull();
    expect(sent(undefined, '2026-12-31T23:30')).toBeNull();
    expect([{ night: 'silent' }, { night: 'defer' }, {}].map(isHushed)).toEqual([
      true,
      true,
      false,
    ]);
  });

  it('`sendAt` berilgan — shundan oldin ketmaydi; oʻtgan boʻlsa — darhol', () => {
    expect(sent('silent', '2026-12-30T12:00', '2026-12-30T12:10')).toBe(iso('2026-12-30T12:10'));
    expect(sent('silent', '2026-12-30T12:20', '2026-12-30T12:10')).toBeNull();
  });
});

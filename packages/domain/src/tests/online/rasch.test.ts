import { describe, expect, it } from 'vitest';
import { levelOf, raschScores } from './rasch.js';
import { parseWrittenKey, writtenKeyText } from './written.js';

/** Sintetik: o'quvchi p, savol i — p > i·k bo'lsa to'g'ri (Guttman ga yaqin). */
function matrix(n: number, items: number): (0 | 1)[][] {
  return Array.from({ length: n }, (_, p) =>
    Array.from({ length: items }, (_, i) => ((p * 7 + i * 3) % 11 < (p % 9) + 2 ? 1 : 0) as 0 | 1),
  );
}

describe('T-281 raschScores (F-08)', () => {
  it('15 tadan kam topshiruvchi — hisoblanmaydi', () => {
    expect(raschScores(matrix(14, 10))).toBeNull();
  });

  it('ko‘p to‘g‘ri javob — yuqori standart ball; o‘rtacha 50', () => {
    const m = matrix(20, 12);
    const r = raschScores(m);
    expect(r).not.toBeNull();
    const raw = m.map((row) => row.reduce<number>((a, v) => a + v, 0));
    const hi = raw.indexOf(Math.max(...raw));
    const lo = raw.indexOf(Math.min(...raw));
    expect(r!.standardScore[hi]).toBeGreaterThan(r!.standardScore[lo] as number);
    const avg = r!.standardScore.reduce((a, v) => a + v, 0) / 20;
    expect(avg).toBeGreaterThan(49);
    expect(avg).toBeLessThan(51);
  });

  it('deterministik: ikki marta bir xil natija', () => {
    const m = matrix(18, 10);
    expect(raschScores(m)).toEqual(raschScores(m));
  });

  it('hamma bir xil — hamma 50; ma‘lumotsiz savollar tashlanadi', () => {
    const same = Array.from({ length: 16 }, () => [1, 0, 1, 0] as (0 | 1)[]);
    expect(raschScores(same)).toBeNull();
  });

  it('daraja chegaralari', () => {
    expect([72, 65, 60, 55, 50, 46, 45.9].map(levelOf)).toEqual([
      'A+',
      'A',
      'B+',
      'B',
      'C+',
      'C',
      null,
    ]);
  });
});

describe('T-280 parseWrittenKey', () => {
  it('raqamli → numeric, matn → text, ketma-ket va raqamlangan', () => {
    const r = parseWrittenKey('31: 12,5\n32-Navoiy | Navoi', 31, 32);
    expect(r.errors).toEqual([]);
    expect(r.answers[0]).toEqual({ t: 'numeric', v: '12,5' });
    expect(r.answers[1]).toEqual({ t: 'text', any: ['Navoiy', 'Navoi'], norm: 'uz+cyr' });
    const seq = parseWrittenKey('7\n8', 5, 6);
    expect(seq.errors).toEqual([]);
    expect(seq.answers).toEqual([
      { t: 'numeric', v: '7' },
      { t: 'numeric', v: '8' },
    ]);
  });

  it('xatolar: oraliqdan tashqari, ikki marta, bo‘sh', () => {
    const r = parseWrittenKey('40: 1\n31: 2\n31: 3', 31, 32);
    expect(r.errors.join(' ')).toMatch(/40-savol/u);
    expect(r.errors.join(' ')).toMatch(/ikki marta/u);
    expect(r.answers[1]).toBeNull();
  });

  it('qaytarish matni', () => {
    const r = parseWrittenKey('31: 12\n32: a | b', 31, 32);
    expect(writtenKeyText(r.answers, 31)).toBe('31: 12\n32: a | b');
  });
});

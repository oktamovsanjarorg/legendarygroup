import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { correctTuition, releaseExcess, type TuitionLine } from './date-correction.js';

const line = (gross: bigint, credit = 0n): TuitionLine => ({ gross, credit });
const FULL = 450_000n;
const run = (written: TuitionLine, before: TuitionLine, after: TuitionLine) =>
  correctTuition({ written, before, after, full: FULL });

describe('T-537 correctTuition (BR-3, BR-4)', () => {
  it('oy oʻrtasi → oy boshi: toʻliq narx', () => {
    expect(run(line(103_000n), line(103_000n), line(FULL))).toEqual({
      ...line(FULL),
      repriced: false,
    });
  });
  it('sana bu oyga taʼsir qilmasa — narx keyin oʻzgargan boʻlsa ham tegilmaydi', () => {
    expect(run(line(400_000n, 5n), line(FULL), line(FULL))).toEqual({
      ...line(400_000n, 5n),
      repriced: false,
    });
  });
  it('Q-94: ataylab yozilmagan oy yozilmaydi; eski qarz (T-145) almashmaydi', () => {
    expect(run(line(0n), line(200_000n), line(FULL)).gross).toBe(0n);
    expect(run(line(70_000n), line(0n), line(FULL)).gross).toBe(70_000n);
  });
  it('T-525: qisman oʻrniga toʻliq olingan oy toʻliqligicha qoladi', () => {
    expect(run(line(FULL), line(103_000n), line(200_000n)).gross).toBe(FULL);
    // toʻliq — qoidaning oʻzi edi: yangi sana boʻyicha kamayadi
    expect(run(line(FULL), line(FULL), line(200_000n)).gross).toBe(200_000n);
  });
  it('narx oʻzgargan: hozirgi narxda, belgi bilan', () => {
    expect(run(line(90_000n), line(103_000n), line(200_000n))).toEqual({
      ...line(200_000n),
      repriced: true,
    });
  });
  it('BR-5/9 kredit: faqat sana tufayli oʻzgargan qismi; oy yoʻqolsa kredit ham', () => {
    expect(run(line(FULL, 40_000n), line(FULL, 40_000n), line(FULL, 0n)).credit).toBe(0n);
    expect(run(line(FULL, 40_000n), line(FULL, 40_000n), line(0n)).credit).toBe(0n);
    expect(run(line(0n), line(0n), line(FULL, 30_000n))).toMatchObject(line(FULL, 30_000n));
  });
  it('T-539: boshqa guruhga oʻtgan kredit takrorlanmaydi, qolgani beriladi', () => {
    const written = line(0n);
    const c = { written, before: written, after: line(FULL, 40_000n), full: FULL };
    expect(correctTuition({ ...c, elsewhere: 40_000n }).credit).toBe(0n);
    expect(correctTuition({ ...c, elsewhere: 30_000n }).credit).toBe(10_000n);
    expect(correctTuition({ ...c, elsewhere: 90_000n }).credit).toBe(0n);
    // Yozilgan kredit kamaytirilmaydi: sana uni oʻzgartirmagan
    const kept = { ...c, written: line(FULL, 5_000n), before: line(FULL, 40_000n) };
    expect(correctTuition({ ...kept, elsewhere: 40_000n }).credit).toBe(5_000n);
  });
  it('T-539 xossa: ikki guruhdagi jami kredit oʻquvchi haqidan oshmaydi', () => {
    const sum = fc.bigInt({ min: 0n, max: 2_000_000n });
    fc.assert(
      fc.property(sum, sum, sum, (gross, credit, elsewhere) => {
        const c = { written: line(0n), before: line(0n), after: line(gross, credit), full: gross };
        const given = correctTuition({ ...c, elsewhere }).credit;
        expect(given + elsewhere <= (credit > elsewhere ? credit : elsewhere)).toBe(true);
      }),
    );
  });
  it('xossa: 0 ≤ kredit ≤ narx; sana qaytarilsa summa ham qaytadi', () => {
    const sum = fc.bigInt({ min: 1n, max: 2_000_000n });
    fc.assert(
      fc.property(sum, sum, sum, (a, b, c) => {
        const there = run(line(a), line(a), line(b, c));
        expect(there.credit >= 0n && there.credit <= there.gross).toBe(true);
        expect(run(there, line(b, c), line(a)).gross).toBe(a);
      }),
    );
  });
});

describe('T-537 releaseExcess (BR-12)', () => {
  it('oxirgi toʻlovdan boshlab boʻshaydi', () => {
    const parts = [
      { paymentId: 'new', amount: 100n },
      { paymentId: 'old', amount: 300n },
    ];
    expect(releaseExcess(parts, 150n)).toEqual([
      { paymentId: 'new', amount: 0n },
      { paymentId: 'old', amount: 250n },
    ]);
    expect(releaseExcess(parts, 0n)).toEqual([]);
  });
  it('xossa: boʻshagan summa aynan ortiqchaga teng, manfiy taqsimot yoʻq', () => {
    const amounts = fc.array(fc.bigInt({ min: 1n, max: 1_000_000n }), { minLength: 1 });
    fc.assert(
      fc.property(amounts, fc.nat(100), (list, pct) => {
        const parts = list.map((amount, i) => ({ paymentId: String(i), amount }));
        const total = list.reduce((a, b) => a + b, 0n);
        const excess = (total * BigInt(pct)) / 100n;
        const after = new Map(releaseExcess(parts, excess).map((p) => [p.paymentId, p.amount]));
        const left = parts.reduce((a, p) => a + (after.get(p.paymentId) ?? p.amount), 0n);
        expect(left).toBe(total - excess);
        expect([...after.values()].every((v) => v >= 0n)).toBe(true);
      }),
    );
  });
});

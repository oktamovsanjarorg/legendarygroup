import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { addDaysYmd, addMonthsClamped, coverageUntil } from './coverage.js';
import { coverageFit, type CoverageFitInput } from './coverage-fit.js';

const PRICE = 650_000n;
const fit = (from: string, until: string, amount: bigint, over: Partial<CoverageFitInput> = {}) =>
  coverageFit({
    from,
    until,
    amount,
    monthlyPrice: PRICE,
    lowestPrice: PRICE,
    suggestedUntil: null,
    suggestedFrom: from,
    ...over,
  });

describe('BR-40: qoʻlda yozilgan muddat summaga mosmi (T-527)', () => {
  it('BR-40: bir oylik pulga bir yil — aniq xato, yetadigan sana aytiladi', () => {
    const suggestedUntil = '2026-12-31';
    expect(fit('2027-01-01', '2027-12-31', PRICE, { suggestedUntil })).toEqual({
      verdict: 'impossible',
      enoughUntil: '2027-01-31',
    });
    // Prod'dagi holat: yil xato yozilgan
    expect(fit('2026-12-01', '2027-12-31', PRICE, { suggestedUntil }).verdict).toBe('impossible');
  });

  it('BR-40: bir necha oyga oldindan toʻlash — mos', () => {
    expect(fit('2026-12-01', '2027-02-28', 3n * PRICE).verdict).toBe('ok');
    expect(fit('2026-12-01', '2027-11-30', 12n * PRICE).verdict).toBe('ok');
    // Chegirmali oldindan toʻlov (3 oyga 10% kam) — faqat ogohlantirish
    expect(fit('2026-12-01', '2027-02-28', 1_755_000n).verdict).toBe('long');
  });

  it('BR-40: pulidan uzun — ogohlantirish, toʻrt oy va undan uzun — xato', () => {
    expect(fit('2026-12-01', '2027-01-31', PRICE).verdict).toBe('long');
    expect(fit('2026-12-01', '2027-02-28', PRICE).verdict).toBe('long');
    expect(fit('2026-12-01', '2027-03-31', PRICE).verdict).toBe('impossible');
  });

  it('BR-40: pul koʻproqqa yetadi — ogohlantirish', () => {
    expect(fit('2026-12-01', '2026-12-31', 3n * PRICE)).toEqual({
      verdict: 'short',
      enoughUntil: '2027-02-28',
    });
  });

  it('BR-3: proporsional birinchi oy oy oxirigacha — mos; bir yil — xato', () => {
    const o = { suggestedUntil: '2026-12-31' };
    expect(fit('2026-12-20', '2026-12-31', 103_000n, o).verdict).toBe('ok');
    expect(fit('2026-12-01', '2026-12-31', 103_000n, o).verdict).toBe('ok');
    expect(fit('2026-12-20', '2027-12-31', 103_000n, o).verdict).toBe('impossible');
  });

  it('BR-6: ikki guruhdan bittasiga uch oy oldindan — saqlanadi (ogohlantirish)', () => {
    const o = { monthlyPrice: 1_100_000n, lowestPrice: 450_000n };
    expect(fit('2026-12-01', '2027-02-28', 1_350_000n, o).verdict).toBe('long');
  });

  it('BR-40: qisman toʻlov butun oyga — ogohlantirish; sana 1–3 kun farqi — mos', () => {
    expect(fit('2026-12-01', '2026-12-31', 100_000n).verdict).toBe('long');
    expect(fit('2026-12-28', '2027-01-28', PRICE).verdict).toBe('ok');
  });

  it('BR-40: narx nomaʼlum — tekshirilmaydi; bir kunga yetmagan summaga bir yil — xato', () => {
    const o = { monthlyPrice: 0n, lowestPrice: 0n };
    expect(fit('2026-12-01', '2027-11-30', PRICE, o)).toEqual({ verdict: 'ok', enoughUntil: null });
    expect(fit('2026-12-01', '2027-11-30', 1_000n)).toEqual({
      verdict: 'impossible',
      enoughUntil: null,
    });
  });

  it('BR-40: muddat taklifdan oldin boshlansa ham bir oylik pulga bir yil — aniq xato', () => {
    const debt = { suggestedFrom: '2026-12-01', suggestedUntil: '2026-12-31' };
    expect(fit('2026-01-01', '2026-12-31', PRICE, debt).verdict).toBe('impossible');
    expect(fit('2025-12-01', '2026-12-31', PRICE, debt).verdict).toBe('impossible');
    // Bazadagi eski xato yozuv (2027-12-31 gacha) keyingi toʻlovda tekshiruvni oʻchirmaydi
    const old = { suggestedFrom: '2028-01-01', suggestedUntil: '2028-01-31' };
    expect(fit('2027-01-01', '2027-12-31', PRICE, old)).toEqual({
      verdict: 'impossible',
      enoughUntil: '2027-01-31',
    });
  });

  it('BR-40: guruh toʻxtatilgan (narx nomaʼlum) — qarz bilan oldindan toʻlov rad etilmaydi', () => {
    const o = {
      monthlyPrice: 0n,
      lowestPrice: 0n,
      suggestedFrom: '2026-11-01',
      suggestedUntil: '2026-11-30',
    };
    expect(fit('2026-11-01', '2027-01-31', 3n * PRICE, o).verdict).toBe('ok');
  });

  const ymd = fc
    .date({ min: new Date('2024-01-01'), max: new Date('2030-12-31'), noInvalidDate: true })
    .map((d) => d.toISOString().slice(0, 10));
  const price = fc.bigInt({ min: 100_000n, max: 5_000_000n });

  it('BR-40 xossa: ikki oygacha muddat hech qachon rad etilmaydi (qisman toʻlov)', () => {
    fc.assert(
      fc.property(ymd, price, fc.bigInt({ min: 1n, max: 5_000_000n }), (from, p, amount) => {
        const until = addDaysYmd(addMonthsClamped(from, 2), -1);
        expect(fit(from, until, amount, { monthlyPrice: p, lowestPrice: p }).verdict).not.toBe(
          'impossible',
        );
      }),
    );
  });

  it('BR-40 xossa: n oylik pul — n oy muddat har doim mos; taklifning oʻzi ham mos', () => {
    fc.assert(
      fc.property(ymd, price, fc.integer({ min: 1, max: 24 }), (from, p, n) => {
        const until = addDaysYmd(addMonthsClamped(from, n), -1);
        const base = {
          from,
          suggestedFrom: from,
          amount: p * BigInt(n),
          monthlyPrice: p,
          lowestPrice: p,
        };
        expect(coverageFit({ ...base, until, suggestedUntil: null }).verdict).toBe('ok');
        const auto = coverageUntil(base);
        expect(coverageFit({ ...base, until: auto!, suggestedUntil: auto }).verdict).toBe('ok');
      }),
    );
  });

  it('BR-40 xossa: summa oshsa muddat «aniq xato»ga aylanib qolmaydi', () => {
    fc.assert(
      fc.property(
        fc.record({
          from: ymd,
          p: price,
          days: fc.integer({ min: 0, max: 800 }),
          amount: fc.bigInt({ min: 1n, max: 30_000_000n }),
          more: fc.bigInt({ min: 0n, max: 30_000_000n }),
        }),
        ({ from, p, days, amount, more }) => {
          const at = (a: bigint) =>
            coverageFit({
              from,
              until: addDaysYmd(from, days),
              amount: a,
              monthlyPrice: p,
              lowestPrice: p,
              suggestedUntil: null,
              suggestedFrom: from,
            }).verdict;
          if (at(amount) !== 'impossible') expect(at(amount + more)).not.toBe('impossible');
        },
      ),
    );
  });
});

import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import {
  ceilScore,
  mapAttempts,
  roundScore,
  sameResult,
  sectionNames,
  toLgShape,
} from './utest-mapping.js';
import type { UtestAttempt } from './utest.schema.js';

const DTM = [
  { title: 'Matematika', fromQ: 1, toQ: 30, max: 93 },
  { title: 'Fizika', fromQ: 31, toQ: 60, max: 63 },
  { title: null, fromQ: 61, toQ: 70, max: 11 },
];

const attempt = (over: Partial<UtestAttempt> = {}): UtestAttempt => ({
  telegramId: 111,
  name: 'Aziz Karimov',
  rawScore: 92.5,
  maxScore: 167,
  percent: 55.4,
  sections: [
    { title: 'Matematika', fromQ: 1, toQ: 30, raw: 62 },
    { title: 'Fizika', fromQ: 31, toQ: 60, raw: 23.1 },
    { title: null, fromQ: 61, toQ: 70, raw: 7.7 },
  ],
  ...over,
});

describe('BR-34: utest bali LG butun shkalasiga (Q-128)', () => {
  it('yarimi yuqoriga, float xatosisiz', () => {
    expect(roundScore(92.5)).toBe(93);
    expect(roundScore(92.499)).toBe(92);
    expect(roundScore(0.1 + 0.2 + 2.2)).toBe(3); // 2.5000000000000004 emas, 2.5 → 3
    expect(ceilScore(188.1)).toBe(189);
    expect(ceilScore(189)).toBe(189);
  });

  it('BR-34: natija hech qachon 0..maks. oralig‘idan chiqmaydi (xossa)', () => {
    fc.assert(
      fc.property(
        fc.double({ min: -50, max: 500, noNaN: true }),
        fc.double({ min: 0.5, max: 300, noNaN: true }),
        (raw, max) => {
          const shape = toLgShape({ maxScore: max, sections: [] });
          const { results } = mapAttempts(
            [attempt({ rawScore: raw, sections: [] })],
            new Map([['111', 's1']]),
            shape,
          );
          const score = results[0]?.score ?? -1;
          return Number.isInteger(score) && score >= 0 && score <= shape.maxScore;
        },
      ),
    );
  });
});

describe('toLgShape', () => {
  it('maks. va bo‘limlar; nomsiz bo‘lim — savollar oralig‘i', () => {
    expect(toLgShape({ maxScore: 167, sections: DTM })).toEqual({
      maxScore: 167,
      sections: [
        { name: 'Matematika', maxScore: 93 },
        { name: 'Fizika', maxScore: 63 },
        { name: '61–70-savollar', maxScore: 11 },
      ],
    });
  });

  it('bitta bo‘lim — bo‘limsiz test; maks. 0 bo‘lsa ham kamida 1', () => {
    expect(toLgShape({ maxScore: 0, sections: [DTM[0]!] })).toEqual({ maxScore: 1, sections: [] });
  });

  it('takror nom — «(2)»', () => {
    expect(
      sectionNames([
        { title: 'Blok', fromQ: 1, toQ: 5 },
        { title: 'Blok', fromQ: 6, toQ: 9 },
      ]),
    ).toEqual(['Blok', 'Blok (2)']);
  });
});

describe('mapAttempts', () => {
  const shape = toLgShape({ maxScore: 167, sections: DTM });

  it('Telegram ID bo‘yicha topadi, bo‘lim ballarini yaxlitlaydi', () => {
    const { results, unmatched } = mapAttempts([attempt()], new Map([['111', 's1']]), shape);
    expect(unmatched).toEqual([]);
    expect(results).toEqual([
      {
        studentId: 's1',
        score: 93,
        sectionScores: [
          { sectionName: 'Matematika', score: 62 },
          { sectionName: 'Fizika', score: 23 },
          { sectionName: '61–70-savollar', score: 8 },
        ],
      },
    ]);
  });

  it('guruhda yo‘q o‘quvchi — faqat ismi bilan unmatched', () => {
    const { results, unmatched } = mapAttempts(
      [attempt({ telegramId: 999, name: 'Begona' })],
      new Map([['111', 's1']]),
      shape,
    );
    expect(results).toEqual([]);
    expect(unmatched).toEqual([{ name: 'Begona' }]);
  });

  it('bitta o‘quvchiga ikki marta yozilmaydi', () => {
    const { results } = mapAttempts(
      [attempt(), attempt({ rawScore: 10 })],
      new Map([['111', 's1']]),
      shape,
    );
    expect(results).toHaveLength(1);
    expect(results[0]?.score).toBe(93);
  });
});

describe('sameResult', () => {
  it('ball yoki bo‘lim o‘zgarsa — boshqa', () => {
    const a = { score: 5, sectionScores: [{ sectionName: 'A', score: 5 }] };
    expect(sameResult(a, { ...a })).toBe(true);
    expect(sameResult(a, { ...a, score: 6 })).toBe(false);
    expect(sameResult(a, { score: 5, sectionScores: [{ sectionName: 'A', score: 4 }] })).toBe(
      false,
    );
    expect(sameResult(a, { score: 5, sectionScores: [] })).toBe(false);
  });
});

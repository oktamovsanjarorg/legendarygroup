import { describe, expect, it } from 'vitest';
import { detectColumns, resolveColumns } from './import-columns.js';

const SECTIONS = [
  { name: 'Grammar', maxScore: 20 },
  { name: 'Reading', maxScore: 20 },
];

describe('FR-GRD-4 ustunlarni moslashtirish', () => {
  it('shablon sarlavhasi — kod, ism, umumiy, boʻlimlar', () => {
    const h = [
      'Oʻquvchi kodi',
      'F.I.Sh',
      'Umumiy ball (maks. 40)',
      'Grammar (maks. 20)',
      'Reading (maks. 20)',
    ];
    expect(detectColumns(h, SECTIONS)).toEqual({
      code: 1,
      name: 2,
      score: 3,
      sections: { Grammar: 4, Reading: 5 },
    });
  });

  it('boshqa tartib (titul skaneri): ism, jami, kod', () => {
    const h = ['№', 'Ism familiya', 'Reading', 'Jami', 'ID', 'Grammar'];
    expect(detectColumns(h, SECTIONS)).toEqual({
      code: 5,
      name: 2,
      score: 4,
      sections: { Grammar: 6, Reading: 3 },
    });
  });

  it('nomaʼlum sarlavha — shablon tartibi', () => {
    expect(detectColumns(['a', 'b', 'c'], [])).toEqual({
      code: 1,
      name: 2,
      score: 3,
      sections: {},
    });
  });

  it('eslab qolingan moslashtirish ustun — yangi boʻlim sarlavhadan', () => {
    const h = ['x', 'Ism', 'y', 'Ball', 'Reading', 'Grammar'];
    const saved = { code: null, name: 2, score: 4, sections: { Grammar: 6 } };
    expect(resolveColumns(h, SECTIONS, saved)).toEqual({
      code: null,
      name: 2,
      score: 4,
      sections: { Grammar: 6, Reading: 5 },
    });
  });

  it('eslab qolingan fayldan tashqarida — taxminga qaytadi', () => {
    const h = ['Kod', 'F.I.Sh', 'Umumiy'];
    expect(resolveColumns(h, [], { code: 1, name: 2, score: 9, sections: {} })).toEqual({
      code: 1,
      name: 2,
      score: 3,
      sections: {},
    });
  });
});

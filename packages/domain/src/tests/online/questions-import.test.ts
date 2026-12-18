import { describe, expect, it } from 'vitest';
import {
  HEADER_ERROR,
  parsePointsMilli,
  parseQuestionLines,
  parseQuestionTable,
  sectionsFromPoints,
} from './questions-import.js';

const head = ['Savol', 'A', 'B', 'C', 'D', 'Toʻgʻri', 'Ball'];

describe('parseQuestionTable', () => {
  it('toʻgʻri qatorlar: variantlar, kalit harfi, ball (standart 1)', () => {
    const r = parseQuestionTable([
      head,
      ['2+2?', '3', '4', '5', '6', 'B', '2'],
      ['Poytaxt?', 'Toshkent', 'Samarqand', '', '', 'a', ''],
    ]);
    expect(r.errors).toEqual([]);
    expect(r.questions).toEqual([
      { text: '2+2?', options: ['3', '4', '5', '6'], correct: 'b', pointsMilli: 2000 },
      { text: 'Poytaxt?', options: ['Toshkent', 'Samarqand'], correct: 'a', pointsMilli: 1000 },
    ]);
  });

  it('sarlavha boʻlmasa — aniq xato', () => {
    expect(parseQuestionTable([['1', '2']]).errors).toEqual([{ line: 1, message: HEADER_ERROR }]);
  });

  it('qator raqami bilan xatolar; xato qator qolganlarni toʻxtatmaydi', () => {
    const r = parseQuestionTable([
      head,
      ['', 'a', 'b', '', '', 'a', ''],
      ['Q2', 'a', '', 'c', '', 'a', ''],
      ['Q3', 'a', 'b', '', '', 'c', ''],
      ['Q4', 'a', 'b', '', '', '', ''],
      ['Q5', 'a', 'b', '', '', 'a', 'x'],
      [],
      ['Q7', 'a', 'b', '', '', 'б', '1,5'],
    ]);
    expect(r.errors.map((e) => e.line)).toEqual([2, 3, 4, 5, 6]);
    expect(r.questions).toHaveLength(1);
    expect(r.questions[0]).toMatchObject({ correct: 'b', pointsMilli: 1500 });
  });

  it('ustun tartibi erkin, kirill sarlavha', () => {
    const r = parseQuestionTable([
      ['Ball', 'Javob', 'B', 'A', 'Савол'],
      ['3', 'a', 'ikki', 'bir', 'Q'],
    ]);
    expect(r.questions[0]).toMatchObject({
      options: ['bir', 'ikki'],
      correct: 'a',
      pointsMilli: 3000,
    });
  });

  it('boʻsh fayl va 200 dan koʻp savol', () => {
    expect(parseQuestionTable([head]).errors[0]?.message).toMatch(/savol topilmadi/u);
    const many = Array.from({ length: 201 }, () => ['Q', 'a', 'b', '', '', 'a', '']);
    expect(parseQuestionTable([head, ...many]).errors.some((e) => /200/u.test(e.message))).toBe(
      true,
    );
  });
});

describe('parseQuestionLines', () => {
  it('«1.» savol, «A)» variantlar (har biri alohida yoki bir qatorda), oxirida javoblar kaliti', () => {
    const r = parseQuestionLines([
      'Matematika testi',
      '1. 2+2 nechchi?',
      'A) 3',
      'B) 4',
      'C) 5   D) 6',
      '2) Poytaxt?',
      'A. Toshkent B. Buxoro',
      'Javoblar: 1-B 2-A',
    ]);
    expect(r.errors).toEqual([]);
    expect(r.questions.map((q) => [q.text, q.options.length, q.correct])).toEqual([
      ['2+2 nechchi?', 4, 'b'],
      ['Poytaxt?', 2, 'a'],
    ]);
  });

  it('har savol ostida «Javob: C» va «Ball: 2»', () => {
    const r = parseQuestionLines(['1. Q', 'A) x', 'B) y', 'C) z', 'Javob: C', 'Ball: 2']);
    expect(r.questions[0]).toMatchObject({ correct: 'c', pointsMilli: 2000 });
  });

  it('kalitda javobi yoʻq savol — xato savol raqami bilan', () => {
    const r = parseQuestionLines(['1. Q', 'A) x', 'B) y', '2. W', 'A) x', 'B) y', 'Javoblar: 1-A']);
    expect(r.errors).toEqual([{ line: 2, message: 'Toʻgʻri javob koʻrsatilmagan.' }]);
    expect(r.questions).toHaveLength(1);
  });
});

describe('ball va boʻlimlar', () => {
  it('parsePointsMilli', () => {
    expect(parsePointsMilli('1')).toBe(1000);
    expect(parsePointsMilli('0,5')).toBe(500);
    expect(parsePointsMilli('2.25')).toBe(2250);
    expect(parsePointsMilli('0')).toBeNull();
    expect(parsePointsMilli('abc')).toBeNull();
  });
  it('ketma-ket bir xil ball — bitta boʻlim; 12 dan oshsa null', () => {
    expect(sectionsFromPoints([1000, 1000, 2000])).toEqual([
      { id: 's1', from: 1, to: 2, pointsMilli: '1000' },
      { id: 's2', from: 3, to: 3, pointsMilli: '2000' },
    ]);
    expect(sectionsFromPoints(Array.from({ length: 13 }, (_, i) => 1000 + i * 100))).toBeNull();
  });
});

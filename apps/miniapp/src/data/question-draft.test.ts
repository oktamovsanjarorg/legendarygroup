import { describe, expect, it } from 'vitest';
import { checkDrafts, emptyQuestion, fromInputs, pointsToMilli } from './question-draft.js';

describe('savol qoralamasi', () => {
  it('bo‘sh savollar tashlanadi, toʻgʻrilari tayyor', () => {
    const ok = {
      ...emptyQuestion(),
      text: '2+2?',
      options: ['3', '4', '', ''],
      correct: 'b',
      points: '1,5',
    };
    const r = checkDrafts([emptyQuestion(), ok]);
    expect(r.errors).toEqual([]);
    expect(r.questions).toEqual([
      { text: '2+2?', options: ['3', '4'], correct: 'b', pointsMilli: 1500 },
    ]);
  });

  it('xato — savol raqami bilan', () => {
    const a = { ...emptyQuestion(), text: 'Q', options: ['x', 'y', '', ''] };
    const b = { ...emptyQuestion(), text: 'Q2', options: ['x', '', 'z', ''], correct: 'a' };
    const c = { ...emptyQuestion(), options: ['x', 'y', '', ''], correct: 'a' };
    expect(checkDrafts([a, b, c]).errors).toEqual([
      '1-savol: toʻgʻri javob tanlanmagan',
      '2-savol: kamida 2 ta toʻldirilgan variant kerak',
      '3-savol: savol matni yoʻq',
    ]);
  });

  it('import → qoralama → qaytadan bir xil', () => {
    const q = { text: 'Q', options: ['a', 'b'], correct: 'a', pointsMilli: 2500 };
    const drafts = fromInputs([q]);
    expect(drafts[0]?.points).toBe('2,5');
    expect(checkDrafts(drafts).questions).toEqual([q]);
    expect(pointsToMilli('0')).toBeNull();
  });
});

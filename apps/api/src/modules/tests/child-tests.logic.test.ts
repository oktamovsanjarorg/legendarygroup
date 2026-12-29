import { describe, expect, it } from 'vitest';
import { childTestResult } from './child-tests.logic.js';

const res = (correct: number[], wrong: number[], percent: number) => ({
  rawMilli: String(correct.length * 1000),
  maxMilli: '4000',
  percent,
  scaled: null,
  grade: null,
  correct: correct.length,
  wrong: wrong.length,
  blank: 4 - correct.length - wrong.length,
  sections: [{ id: 'A', correct: correct.length, wrong: wrong.length, blank: 0, percent }],
  perQuestion: [1, 2, 3, 4].map((q) => ({
    q,
    state:
      q === 4 ? 'void' : correct.includes(q) ? 'correct' : wrong.includes(q) ? 'wrong' : 'blank',
  })),
});
const own = { result: res([1], [2], 25), answers: { '1': 'a', '2': 'c' } };
const other = { result: res([1, 2], [3], 50), answers: { '1': 'a', '2': 'b', '3': 'd' } };
const test = { id: 't', title: 'Mock', date: '2026-12-16', questionCount: 4 };

describe('T-261 childTestResult (MG-03)', () => {
  it('yopilgan test: eng qiyin savollar — guruh ulushi va farzand holati; bekor qilingani yoʻq', () => {
    const r = childTestResult({ test, own, all: [own, other], voided: new Set([4]), closed: true });
    expect(r).toMatchObject({
      percent: 25,
      correct: 1,
      wrong: 1,
      groupAverage: 37.5,
      participants: 2,
    });
    expect(r?.sections).toEqual([{ id: 'A', correct: 1, wrong: 1, blank: 0, percent: 25 }]);
    expect(r?.hardest).toEqual([
      { q: 3, correctPct: 0, state: 'blank' },
      { q: 2, correctPct: 50, state: 'wrong' },
      { q: 1, correctPct: 100, state: 'correct' },
    ]);
  });

  it('ochiq test — «eng qiyin» boʻsh; natijasiz urinish — null', () => {
    const open = childTestResult({
      test,
      own,
      all: [own, other],
      voided: new Set(),
      closed: false,
    });
    expect(open?.hardest).toEqual([]);
    expect(open?.closed).toBe(false);
    expect(
      childTestResult({ test, own: { result: null }, all: [], voided: new Set(), closed: true }),
    ).toBeNull();
  });
});

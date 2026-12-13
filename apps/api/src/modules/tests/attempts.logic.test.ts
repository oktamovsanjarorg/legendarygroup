import { describe, expect, it } from 'vitest';
import {
  deadlineOf,
  effectiveDeadline,
  gradeTest,
  isLate,
  LATE_GRACE_MS,
  mergeAnswers,
  scoreView,
} from './attempts.logic.js';

const at = (iso: string) => new Date(iso);
const start = at('2026-12-13T10:00:00Z');

describe('T-273 deadlineOf / effectiveDeadline (BR-45)', () => {
  it('vaqt chegarasi va yopilish vaqtining eng ertasi', () => {
    expect(deadlineOf(start, {})).toBeNull();
    expect(deadlineOf(start, { timeLimitMin: 30 })).toEqual(at('2026-12-13T10:30:00Z'));
    const closesAt = '2026-12-13T10:20:00Z';
    expect(deadlineOf(start, { timeLimitMin: 30, closesAt })).toEqual(at(closesAt));
    expect(deadlineOf(start, { closesAt })).toEqual(at(closesAt));
  });

  it('ustoz testni ertaroq yopsa — urinish ham o‘sha paytda tugaydi', () => {
    const own = at('2026-12-13T10:30:00Z');
    expect(effectiveDeadline(own, {})).toEqual(own);
    expect(effectiveDeadline(own, { closesAt: '2026-12-13T10:05:00Z' })).toEqual(
      at('2026-12-13T10:05:00Z'),
    );
    expect(effectiveDeadline(null, {})).toBeNull();
  });

  it('kechikish — imtiyozdan keyin', () => {
    const d = at('2026-12-13T10:30:00Z');
    expect(isLate(new Date(d.getTime() + LATE_GRACE_MS), d)).toBe(false);
    expect(isLate(new Date(d.getTime() + LATE_GRACE_MS + 1), d)).toBe(true);
    expect(isLate(at('2030-01-01T00:00:00Z'), null)).toBe(false);
  });
});

describe('T-273 mergeAnswers', () => {
  it('qo‘shadi, almashtiradi, null va bo‘sh — o‘chiradi', () => {
    const r = mergeAnswers({ '1': 'a', '2': 'b' }, { '2': 'c', '1': null, '03': 'd', '4': ' ' }, 5);
    expect(r).toEqual({ answers: { '2': 'c', '3': 'd' } });
  });

  it('testda yo‘q savol — xato, hech narsa o‘zgarmaydi', () => {
    const r = mergeAnswers({}, { '0': 'a', '6': 'b', '5': 'c' }, 5);
    expect(r).toEqual({ errors: ['0-savol yoʻq (1–5).', '6-savol yoʻq (1–5).'] });
  });
});

describe('T-273 gradeTest → test_results', () => {
  const test = {
    scale: 'percent' as const,
    onlineSections: [
      { id: 'A', from: 1, to: 2, pointsMilli: '1500' },
      { id: 'B', from: 3, to: 3, pointsMilli: '3100' },
    ],
  };
  const keys = [
    { q: 1, expected: { t: 'choice' as const, v: 'a' } },
    { q: 2, expected: { t: 'choice' as const, v: 'b' } },
    { q: 3, expected: { t: 'choice' as const, v: 'c' } },
  ];

  it('ball millipoint, butun ball pastga, bo‘limlar, JSON (bigint — satr)', () => {
    const g = gradeTest(test, keys, { '1': 'A', '3': 'c' });
    expect(g.scoreMilli).toBe(4600n);
    expect(g.score).toBe(4);
    expect(g.sectionScores).toEqual([
      { sectionName: 'A', score: 1 },
      { sectionName: 'B', score: 3 },
    ]);
    const perQuestion = g.resultJson['perQuestion'] as { pointsMilli: unknown }[];
    expect(perQuestion[0]?.pointsMilli).toBe('1500');
    expect(scoreView(g.resultJson)).toMatchObject({
      rawMilli: '4600',
      maxMilli: '6100',
      correct: 2,
      wrong: 0,
      blank: 1,
    });
  });

  it('natija yo‘q — null', () => {
    expect(scoreView(null)).toBeNull();
  });
});

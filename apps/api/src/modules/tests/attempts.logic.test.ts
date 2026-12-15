import { describe, expect, it } from 'vitest';
import {
  buildReview,
  canReveal,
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

describe('T-275 canReveal (reveal sozlamasi)', () => {
  it('tugamagan urinishda hech qachon', () => {
    for (const reveal of ['never', 'after_close', 'after_submit'] as const)
      expect(canReveal({ reveal }, 'started', 'closed')).toBe(false);
  });

  it('never — yopilgandan keyin ham yoʻq', () => {
    expect(canReveal({ reveal: 'never' }, 'submitted', 'closed')).toBe(false);
  });

  it('after_submit — topshirilishi bilan (test ochiq boʻlsa ham)', () => {
    expect(canReveal({ reveal: 'after_submit' }, 'submitted', 'open')).toBe(true);
    expect(canReveal({ reveal: 'after_submit' }, 'expired', 'open')).toBe(true);
  });

  it('after_close va standart — faqat test yopilgach', () => {
    for (const settings of [{ reveal: 'after_close' as const }, {}]) {
      expect(canReveal(settings, 'submitted', 'open')).toBe(false);
      expect(canReveal(settings, 'submitted', 'scheduled')).toBe(false);
      expect(canReveal(settings, 'submitted', 'closed')).toBe(true);
      expect(canReveal(settings, 'expired', 'closed')).toBe(true);
    }
  });
});

describe('T-275 buildReview', () => {
  const keys = [
    { q: 1, expected: { t: 'choice' as const, v: 'a' } },
    { q: 2, expected: { t: 'choice' as const, any: ['b', 'c'] } },
    { q: 3, expected: { t: 'void' as const } },
    { q: 4, expected: { t: 'numeric' as const, v: '2.5' } },
  ];
  const result = {
    perQuestion: [
      { q: 4, state: 'blank' },
      { q: 1, state: 'correct' },
      { q: 2, state: 'wrong' },
      { q: 3, state: 'void' },
    ],
  };

  it('holat saqlangan natijadan, toʻgʻri javob kalitdan; bekor — null; tartiblangan', () => {
    expect(
      buildReview({
        result,
        attemptKeyVersion: 2,
        testKeyVersion: 2,
        keys,
        answers: { '1': 'a', '2': 'd', '3': 'a' },
      }),
    ).toEqual([
      { q: 1, answer: 'a', correct: 'a', state: 'correct' },
      { q: 2, answer: 'd', correct: 'b/c', state: 'wrong' },
      { q: 3, answer: 'a', correct: null, state: 'void' },
      { q: 4, answer: null, correct: '2.5', state: 'blank' },
    ]);
  });

  it('kalit versiyasi eskirgan (qayta baholash tugamagan) yoki natija yoʻq — null', () => {
    expect(
      buildReview({ result, attemptKeyVersion: 1, testKeyVersion: 2, keys, answers: {} }),
    ).toBeNull();
    expect(
      buildReview({ result, attemptKeyVersion: null, testKeyVersion: 1, keys, answers: {} }),
    ).toBeNull();
    expect(
      buildReview({ result: null, attemptKeyVersion: 1, testKeyVersion: 1, keys, answers: {} }),
    ).toBeNull();
  });
});

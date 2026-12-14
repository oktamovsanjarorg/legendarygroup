import { describe, expect, it } from 'vitest';
import {
  AttemptAnswersSchema,
  ExpectedAnswerSchema,
  OnlineSectionSchema,
  OnlineTestSettingsSchema,
} from './online-tests.js';

describe('T-271 onlayn test kontrakti', () => {
  it('kalit: domen `Expected` shakllari qabul qilinadi', () => {
    for (const e of [
      { t: 'choice', v: 'a' },
      { t: 'choice', any: ['a', 'c'] },
      { t: 'numeric', v: 12.5, tol: 0.01 },
      { t: 'numeric', v: '200', tolPct: 1 },
      { t: 'text', any: ['kislorod'], norm: 'uz+cyr' },
      { t: 'void' },
    ]) {
      expect(ExpectedAnswerSchema.safeParse(e).success, JSON.stringify(e)).toBe(true);
    }
  });

  it('kalit: notoʻgʻri harf, boʻsh roʻyxat, ortiqcha maydon, juda koʻp variant — rad', () => {
    for (const e of [
      { t: 'choice', v: 'g' },
      { t: 'choice', v: 'A' },
      { t: 'choice', any: [] },
      { t: 'choice', v: 'a', extra: 1 },
      { t: 'text', any: Array(9).fill('x') },
      { t: 'numeric', v: 'oʻn' },
      { t: 'multi', v: ['a'] },
    ]) {
      expect(ExpectedAnswerSchema.safeParse(e).success, JSON.stringify(e)).toBe(false);
    }
  });

  it('sozlamalar: standart qiymatlar, oyna tartibi', () => {
    expect(OnlineTestSettingsSchema.parse({})).toEqual({ reveal: 'after_close', variants: 4 });
    const bad = OnlineTestSettingsSchema.safeParse({
      opensAt: '2026-12-14T10:00:00+05:00',
      closesAt: '2026-12-14T09:00:00+05:00',
    });
    expect(bad.success).toBe(false);
    expect(OnlineTestSettingsSchema.safeParse({ variants: 7 }).success).toBe(false);
  });

  it('boʻlim: millipoint satr, from ≤ to', () => {
    expect(
      OnlineSectionSchema.safeParse({ id: 'blok1', from: 1, to: 30, pointsMilli: '3100' }).success,
    ).toBe(true);
    expect(
      OnlineSectionSchema.safeParse({ id: 'b', from: 10, to: 5, pointsMilli: '1000' }).success,
    ).toBe(false);
    expect(
      OnlineSectionSchema.safeParse({ id: 'b', from: 1, to: 5, pointsMilli: 3.1 }).success,
    ).toBe(false);
  });

  it('javoblar: savol raqami → javob yoki null', () => {
    expect(AttemptAnswersSchema.safeParse({ '1': 'a', '2': null, '35': '12,5' }).success).toBe(
      true,
    );
    expect(AttemptAnswersSchema.safeParse({ q1: 'a' }).success).toBe(false);
  });
});

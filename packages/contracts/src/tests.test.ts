import { describe, expect, it } from 'vitest';
import { parseScoreText, ScoreValue } from './tests.js';

describe('BR-41: test bali kasri bilan', () => {
  it('parseScoreText: vergul va nuqta bir xil; boshqa yozuv — null', () => {
    expect(['56', '56,5', ' 56.5 ', '0,125'].map(parseScoreText)).toEqual([56, 56.5, 56.5, 0.125]);
    for (const bad of ['', '-1', '56,', ',5', '1 000', '56,1234', '5e1', '21/30', 'kelmadi'])
      expect(parseScoreText(bad), bad).toBeNull();
  });

  it('ScoreValue: mingdan birgacha har qanday ball oʻtadi, undan maydasi yoʻq', () => {
    for (let milli = 0; milli <= 200_000; milli += 37)
      expect(ScoreValue.safeParse(milli / 1000).success, String(milli)).toBe(true);
    expect(ScoreValue.safeParse(56.12345).success).toBe(false);
    expect(ScoreValue.safeParse(-0.5).success).toBe(false);
  });
});

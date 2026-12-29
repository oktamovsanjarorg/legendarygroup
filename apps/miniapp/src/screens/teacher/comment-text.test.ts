import { describe, expect, it } from 'vitest';
import { hasPhrase, togglePhrase } from './comment-text.js';

describe('Tayyor iboralar (MT-02 izoh oynasi)', () => {
  it('bosilsa qoʻshiladi, yana bosilsa olinadi', () => {
    const one = togglePhrase('', 'Barakalla');
    expect(one).toBe('Barakalla');
    expect(hasPhrase(one, 'Barakalla')).toBe(true);
    expect(togglePhrase(one, 'Barakalla')).toBe('');
  });

  it('ustoz yozgan matn yoʻqolmaydi', () => {
    const own = '3-misolni qayta ishlasin.';
    const both = togglePhrase(own, 'Faol qatnashdi');
    expect(both).toBe('3-misolni qayta ishlasin. Faol qatnashdi');
    expect(togglePhrase(both, 'Faol qatnashdi')).toBe('3-misolni qayta ishlasin');
  });
});

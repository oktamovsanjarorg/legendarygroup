import { describe, expect, it } from 'vitest';
import { parseWrittenKey, writtenKeyText } from './written.js';

describe('T-280 parseWrittenKey', () => {
  it('raqamli → numeric, matn → text, ketma-ket va raqamlangan', () => {
    const r = parseWrittenKey('31: 12,5\n32-Navoiy | Navoi', 31, 32);
    expect(r.errors).toEqual([]);
    expect(r.answers[0]).toEqual({ t: 'numeric', v: '12,5' });
    expect(r.answers[1]).toEqual({ t: 'text', any: ['Navoiy', 'Navoi'], norm: 'uz+cyr' });
    const seq = parseWrittenKey('7\n8', 5, 6);
    expect(seq.errors).toEqual([]);
    expect(seq.answers).toEqual([
      { t: 'numeric', v: '7' },
      { t: 'numeric', v: '8' },
    ]);
  });

  it('xatolar: oraliqdan tashqari, ikki marta, bo‘sh', () => {
    const r = parseWrittenKey('40: 1\n31: 2\n31: 3', 31, 32);
    expect(r.errors.join(' ')).toMatch(/40-savol/u);
    expect(r.errors.join(' ')).toMatch(/ikki marta/u);
    expect(r.answers[1]).toBeNull();
  });

  it('qaytarish matni', () => {
    const r = parseWrittenKey('31: 12\n32: a | b', 31, 32);
    expect(writtenKeyText(r.answers, 31)).toBe('31: 12\n32: a | b');
  });
});

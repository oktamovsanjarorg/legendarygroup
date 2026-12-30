import { describe, expect, it } from 'vitest';
import { suggestCodes } from './teacher-codes.policy.js';

describe('suggestCodes (T-128)', () => {
  it('band kodlarni oʻtkazib, kodsizlarga ketma-ket eng kichik boʻsh kod', () => {
    const rows = [
      { studentId: 'a', code: 1 },
      { studentId: 'b', code: null },
      { studentId: 'c', code: null },
    ];
    const s = suggestCodes(rows, new Set([1, 2, 4]));
    expect(s.get('b')).toBe(3);
    expect(s.get('c')).toBe(5);
    expect(s.has('a')).toBe(false);
  });

  it('999 band boʻlsa — taklif yoʻq (null)', () => {
    const taken = new Set(Array.from({ length: 999 }, (_, i) => i + 1));
    expect(suggestCodes([{ studentId: 'x', code: null }], taken).get('x')).toBeNull();
  });

  const row = (studentId: string, code: number | null) => ({ studentId, code });

  it('T-554: guruhning eng koʻp ishlatilgan yuzligidan davom etadi', () => {
    const rows = [row('a', 104), row('b', 105), row('c', 501), row('x', null), row('y', null)];
    const s = suggestCodes(rows, new Set([104, 105, 106, 201, 501]));
    expect([s.get('x'), s.get('y')]).toEqual([107, 108]);
  });

  it('T-554: guruhda kod yoʻq — ustozning eng kichik kodidan; 999 dan keyin boshidan', () => {
    expect(suggestCodes([row('x', null)], new Set([104, 105])).get('x')).toBe(106);
    const s = suggestCodes([row('a', 999), row('x', null)], new Set([999]));
    expect(s.get('x')).toBe(1);
  });
});

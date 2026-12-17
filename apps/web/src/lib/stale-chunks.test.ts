import { describe, expect, it } from 'vitest';
import { shouldReload } from './stale-chunks.js';

const memory = () => {
  const m = new Map<string, string>();
  return {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
  };
};

describe('eski bo‘lakda qayta yuklash (T-504)', () => {
  it('birinchi marta — qayta yuklaydi, 10 s ichida yana — yo‘q, keyin — yana ha', () => {
    const s = memory();
    expect(shouldReload(s, 1_000_000)).toBe(true);
    expect(shouldReload(s, 1_005_000)).toBe(false);
    expect(shouldReload(s, 1_010_001)).toBe(true);
  });

  it('saqlash yopiq bo‘lsa — aylanib qolmaslik uchun qayta yuklamaydi', () => {
    const closed = {
      getItem: () => {
        throw new Error('SecurityError');
      },
      setItem: () => undefined,
    };
    expect(shouldReload(closed, 1)).toBe(false);
  });
});

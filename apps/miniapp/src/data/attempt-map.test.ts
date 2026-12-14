import type { MyOnlineTestItem } from '@lg/contracts';
import { describe, expect, it } from 'vitest';
import {
  actionOf,
  blanks,
  clockSkew,
  countdown,
  parseQuickEntry,
  remainingMs,
} from './attempt-map.js';

describe('T-275 tez kiritish', () => {
  it('ketma-ket harflar, bo‘sh joy va «-»', () => {
    expect(parseQuickEntry('ab c-d', 5, 4)).toEqual({
      answers: { '1': 'a', '2': 'b', '3': 'c', '4': null, '5': 'd' },
      errors: [],
    });
  });
  it('raqamli, katta va kirill harflar', () => {
    expect(parseQuickEntry('1A, 3) в 10:b', 10, 4).answers).toEqual({
      '1': 'a',
      '3': 'c',
      '10': 'b',
    });
  });
  it('variantdan tashqari harf va ortiqcha savol xato, qolgani qo‘llanadi', () => {
    const r = parseQuickEntry('abex', 3, 4);
    expect(r.answers).toEqual({ '1': 'a', '2': 'b' });
    expect(r.errors).toEqual(['3: e', '4']);
  });
});

describe('T-275 yordamchilar', () => {
  it('javobsiz savollar', () => {
    expect(blanks({ '1': 'a', '2': null, '3': ' ' }, 4)).toEqual([2, 3, 4]);
  });
  it('taymer server vaqtidan', () => {
    const skew = clockSkew('2026-12-14T10:00:00Z', Date.parse('2026-12-14T09:58:00Z'));
    const local = Date.parse('2026-12-14T09:58:00Z');
    expect(remainingMs('2026-12-14T10:05:00Z', local, skew)).toBe(300_000);
    expect(remainingMs('2026-12-14T09:00:00Z', local, skew)).toBe(0);
    expect(remainingMs(null, local, skew)).toBeNull();
    expect(countdown(300_000)).toBe('05:00');
    expect(countdown(3_909_000)).toBe('1:05:09');
  });
  it('ro‘yxatdagi amal', () => {
    const base = { state: 'open', attempt: null } as MyOnlineTestItem;
    expect(actionOf(base)).toBe('start');
    expect(actionOf({ ...base, state: 'scheduled' })).toBe('none');
    const started = { status: 'started', deadlineAt: null, score: null } as const;
    expect(actionOf({ ...base, attempt: started })).toBe('continue');
    expect(actionOf({ ...base, state: 'closed', attempt: started })).toBe('result');
    expect(actionOf({ ...base, attempt: { ...started, status: 'submitted' } })).toBe('result');
  });
});

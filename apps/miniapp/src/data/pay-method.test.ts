import { afterEach, describe, expect, it, vi } from 'vitest';
import { readPayMethod, savePayMethod } from './pay-method.js';

const ALL = ['cash', 'card', 'bank', 'other'] as const;
const QUICK = ['cash', 'card'] as const;

afterEach(() => {
  vi.unstubAllGlobals();
  localStorage.clear();
});

describe('T-309 oxirgi toʻlov usuli', () => {
  it('saqlanmagan — standart; saqlangani qaytadi', () => {
    expect(readPayMethod('u1', ALL, 'cash')).toBe('cash');
    savePayMethod('u1', 'card');
    expect(readPayMethod('u1', ALL, 'cash')).toBe('card');
  });

  it('xodim boʻyicha alohida', () => {
    savePayMethod('u1', 'bank');
    expect(readPayMethod('u2', ALL, 'cash')).toBe('cash');
  });

  it('ekranda yoʻq usul (guruh toʻlovida faqat naqd/karta) — standart', () => {
    savePayMethod('u1', 'bank');
    expect(readPayMethod('u1', QUICK, 'cash')).toBe('cash');
    localStorage.setItem('lg.payMethod.u1', 'bitcoin');
    expect(readPayMethod('u1', ALL, 'cash')).toBe('cash');
  });

  it('localStorage ishlamasa — xato yoʻq, standart', () => {
    const denied = () => {
      throw new Error('denied');
    };
    vi.stubGlobal('localStorage', { getItem: denied, setItem: denied });
    expect(() => savePayMethod('u1', 'card')).not.toThrow();
    expect(readPayMethod('u1', ALL, 'cash')).toBe('cash');
  });
});

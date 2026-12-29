import type { Invoice, StudentResultsResponse } from '@lg/contracts';
import { describe, expect, it } from 'vitest';
import { cardMonths, groupMark, lastTestText, sinceText, thousandsText } from './student-card.js';

const plain = (s: string) => s.replace(/\u00a0/g, ' ');
const invoice = (period: string, total: string, status: Invoice['status']): Invoice => ({
  id: period,
  branchId: 'b',
  studentId: 's',
  period,
  dueDate: `${period}-10`,
  total,
  status,
  createdAt: '',
  updatedAt: '',
});

describe('Oʻquvchi kartasi sonlari (T-552)', () => {
  it('oylar: oxirgi uchtasi eskisidan yangisiga; bekor va 0 soʻmli hisob chiqmaydi', () => {
    const months = cardMonths([
      invoice('2026-12', '800000', 'open'),
      invoice('2026-09', '800000', 'paid'),
      invoice('2026-11', '1450000', 'partially_paid'),
      invoice('2026-10', '347500', 'paid'),
      invoice('2027-01', '800000', 'void'),
      invoice('2026-08', '0', 'paid'),
    ]);
    expect(months.map((m) => [m.name, plain(m.amount), m.status])).toEqual([
      ['Okt', '347,5', 'paid'],
      ['Noy', '1 450', 'partially_paid'],
      ['Dek', '800', 'open'],
    ]);
  });

  it('ming soʻm: bitta oʻnlik, yaxlitlab oshirilmaydi', () => {
    expect(
      ['800000', '103999', '900', '12000000'].map((v) => plain(thousandsText(BigInt(v)))),
    ).toEqual(['800', '103,9', '0,9', '12 000']);
  });

  it('oxirgi test: hamma guruhdan eng yangi, balli bori', () => {
    const test = (date: string, score: number | null, maxScore: number) => ({
      date,
      score,
      maxScore,
    });
    const groups = (...lists: ReturnType<typeof test>[][]) =>
      lists.map((tests) => ({ tests })) as unknown as StudentResultsResponse['groups'];
    expect(
      lastTestText(
        groups(
          [test('2026-12-01', 20, 30)],
          [test('2026-12-12', 124.5, 189), test('2026-12-20', null, 30)],
        ),
      ),
    ).toBe('124,5/189');
    expect(lastTestText(groups([]))).toBeNull();
  });

  it('guruh belgisi va «…dan beri»', () => {
    expect(groupMark('9-A matematika')).toBe('9A');
    expect(groupMark('10-B matematika')).toBe('10B');
    expect(groupMark('Ingliz tili B1')).toBeUndefined();
    expect(sinceText('2026-10-01', '2026-12-26')).toBe('1-oktabrdan beri');
    expect(sinceText('2025-10-01', '2026-12-26')).toBe('1-oktabr, 2025-yildan beri');
  });
});

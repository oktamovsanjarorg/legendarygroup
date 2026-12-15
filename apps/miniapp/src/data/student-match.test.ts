import type { StudentListRow } from '@lg/contracts';
import { describe, expect, it } from 'vitest';
import { matchExisting } from './student-match.js';

const row = (id: string, fullName: string, phone: string | null) =>
  ({ id, fullName, phone, groups: [] }) as unknown as StudentListRow;
const ROWS = [
  row('1', 'Aliyeva Jasmina', '+998901112233'),
  row('2', 'Aliyeva Jasminaxon', null),
  row('3', 'Karimov Ali', '+998905556677'),
];

describe('45-band: bazadagi xuddi shu oʻquvchi', () => {
  it('ism toʻliq mos (registr/apostrof farqsiz) — qisman mos emas', () => {
    expect(matchExisting(ROWS, 'aliyeva jasmina', '').map((r) => r.id)).toEqual(['1']);
  });
  it('oʻquvchining oʻz telefoni mos; qisqa ism (< 5) hisobga olinmaydi; takror yoʻq', () => {
    expect(matchExisting(ROWS, 'Ali', '90 555 66 77').map((r) => r.id)).toEqual(['3']);
    expect(
      matchExisting([...ROWS, ROWS[0] as StudentListRow], 'Aliyeva Jasmina', '+998901112233'),
    ).toHaveLength(1);
  });
  it('hech narsa mos emas — boʻsh', () => {
    expect(matchExisting(ROWS, 'Toshmatov Bekzod', '+998909999999')).toEqual([]);
  });
});

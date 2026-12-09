import { describe, expect, it } from 'vitest';
import { RESULTS } from '../screens/guardian/mock.js';
import { latestResult } from './results-map.js';

const at = (d: string) => new Date(`${d}T12:00:00+05:00`);
const test = (date: string, percent: number) => ({
  id: date,
  name: 'Unit 5',
  date: at(date),
  percent,
});
const grade = (date: string, value: string) =>
  ({ id: date, date: at(date), kind: 'homework', value }) as const;

describe('MG-01 «Oxirgi natija» (T-227)', () => {
  it('eng yangisi — server tartibidan qatʼi nazar', () => {
    const d = { tests: [test('2026-11-03', 76), test('2026-11-10', 83)], grades: [] };
    expect(latestResult(d)?.value).toBe('83%');
    expect(latestResult({ ...d, grades: [grade('2026-11-12', '5')] })?.value).toBe('5');
  });

  it('bir kunda test va baho — test; natija yoʻq — blok yoʻq', () => {
    const same = { tests: [test('2026-11-10', 83)], grades: [grade('2026-11-10', '4')] };
    expect(latestResult(same)?.title).toBe('Unit 5');
    expect(latestResult({ ...RESULTS, tests: [], grades: [] })).toBeUndefined();
  });
});

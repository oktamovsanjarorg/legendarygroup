import { readFileSync } from 'node:fs';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { levelOf, RASCH_MAX_SCORE, RASCH_MIN_SAMPLE } from './rasch-scale.js';
import { calibrate, difficultyWeights, type Mark, raschScores } from './rasch.js';

const SCALE = { center: 50, slope: 14 };

interface Sample {
  name: string;
  calibrated: boolean;
  responses: string[];
  b: number[];
  ball: number[];
}
/** Ona tili loyihasining hisobidan olingan to'qima namunalar (haqiqiy o'quvchi yo'q). */
const samples = JSON.parse(
  readFileSync(new URL('./rasch.fixture.json', import.meta.url), 'utf8'),
) as Sample[];
const rows = (s: Sample) => s.responses.map((r) => [...r].map((c) => (c === '1' ? 1 : 0) as Mark));

const matrix = (people: number, items: number) =>
  fc.array(fc.array(fc.constantFrom<Mark>(0, 1), { minLength: items, maxLength: items }), {
    minLength: people,
    maxLength: people,
  });

describe('T-541 BR-53 raschScores: etalon bilan bir xil', () => {
  it.each(samples.map((s) => [s.name, s] as const))('%s', (_, s) => {
    const r = raschScores(rows(s), SCALE);
    expect(r.calibrated).toBe(s.calibrated);
    expect(r.score).toEqual(s.ball);
    if (s.calibrated) {
      const b = calibrate(rows(s));
      expect(b).toHaveLength(s.b.length);
      b.forEach((x, i) => expect(x).toBeCloseTo(s.b[i] as number, 5));
    }
  });
});

describe('T-541 BR-53 raschScores: xossalar', () => {
  const sum = (r: readonly Mark[]) => r.reduce<number>((a, x) => a + x, 0);

  it('birinchi topshiruvchidan ball; 29 kishida dastlabki, 30 kishida savol qiyinligi bilan', () => {
    const row: Mark[] = [1, 1, 0, 1, 0];
    expect(raschScores([row], SCALE)).toEqual({
      score: [54.7],
      level: ['C+'],
      calibrated: false,
    });
    const many = (n: number) => Array.from({ length: n }, () => row);
    expect(raschScores(many(RASCH_MIN_SAMPLE - 1), SCALE).calibrated).toBe(false);
    expect(raschScores(many(RASCH_MIN_SAMPLE), SCALE).calibrated).toBe(true);
    expect(raschScores([], SCALE).score).toEqual([]);
  });

  it('30 dan kamda ball guruhga bogʻliq emas: yakka va guruh ichida bir xil', () => {
    fc.assert(
      fc.property(matrix(12, 20), (m) => {
        const all = raschScores(m, SCALE).score;
        expect(m.map((row) => raschScores([row], SCALE).score[0])).toEqual(all);
      }),
    );
  });

  it('ball 0..75, teng ogʻirlikdagidan past emas (30-kishidan keyin tushib ketmaydi)', () => {
    fc.assert(
      fc.property(matrix(35, 15), (m) => {
        raschScores(m, SCALE).score.forEach((x, p) => {
          expect(x).toBeGreaterThanOrEqual(raschScores([m[p] as Mark[]], SCALE).score[0] as number);
          expect(x).toBeLessThanOrEqual(RASCH_MAX_SCORE);
        });
      }),
      { numRuns: 30 },
    );
  });

  it('javoblariga yana bitta toʻgʻri javob qoʻshilgan oʻquvchining bali kam emas', () => {
    fc.assert(
      fc.property(matrix(1, 20), fc.nat(19), ([row], i) => {
        const more = (row as Mark[]).map((x, j) => (j === i ? 1 : x));
        const [a, b] = [row as Mark[], more].map((r) => raschScores([r], SCALE).score[0] as number);
        expect(b).toBeGreaterThanOrEqual(a as number);
        expect(sum(more)).toBeGreaterThanOrEqual(sum(row as Mark[]));
      }),
    );
  });

  it('qiyinroq savol ogʻirroq; hammasi bir xil boʻlsa ogʻirlik 1', () => {
    const [easy, mid, hard] = difficultyWeights([-1, 0, 1]);
    expect(easy).toBeLessThan(mid as number);
    expect(mid).toBeLessThan(hard as number);
    expect(difficultyWeights([0.5, 0.5])).toEqual([1, 1]);
  });

  it('daraja chegaralari', () => {
    expect([70, 69.9, 65, 60, 55, 50, 46, 45.9].map(levelOf)).toEqual([
      'A+',
      'A',
      'A',
      'B+',
      'B',
      'C+',
      'C',
      null,
    ]);
  });
});

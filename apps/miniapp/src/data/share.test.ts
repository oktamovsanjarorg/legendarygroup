import { describe, expect, it } from 'vitest';
import { sharePercents } from './share.js';

describe('sharePercents', () => {
  it('yigʻindisi 100; qoldiq eng katta kasrga', () => {
    expect(sharePercents([9_900_000n, 5_200_000n, 4_700_000n])).toEqual([50, 26, 24]);
    expect(sharePercents([1n, 1n, 1n])).toEqual([34, 33, 33]);
  });

  it('boʻsh yoki manfiy boʻlak — 0', () => {
    expect(sharePercents([0n, 0n])).toEqual([0, 0]);
    expect(sharePercents([-5n, 10n])).toEqual([0, 100]);
  });
});

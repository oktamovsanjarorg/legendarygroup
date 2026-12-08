import { describe, expect, it } from 'vitest';
import { joinData, packId, parseJoinData, unpackId } from './join-codec.js';

const A = '0b5a8f3e-1c2d-4e5f-8a9b-0c1d2e3f4a5b';
const B = 'ffffffff-ffff-4fff-bfff-ffffffffffff';

describe('T-229 join callback codec', () => {
  it('UUID ↔ 22 belgi, qaytadi', () => {
    expect(packId(A)).toHaveLength(22);
    expect(unpackId(packId(A))).toBe(A);
    expect(unpackId('short')).toBeNull();
  });

  it('har tugma ≤ 64 bayt va toʻgʻri oʻqiladi', () => {
    for (const d of [joinData.link(A, B), joinData.group(A, B), joinData.reject(A)])
      expect(Buffer.byteLength(d)).toBeLessThanOrEqual(64);
    expect(parseJoinData(joinData.link(A, B))).toEqual({ op: 'link', requestId: A, studentId: B });
    expect(parseJoinData(joinData.group(A, B))).toEqual({ op: 'group', requestId: A, groupId: B });
    expect(parseJoinData(joinData.reject(A))).toEqual({ op: 'reject', requestId: A });
  });

  it('begona/buzuq data → null', () => {
    for (const d of [
      'inv:me',
      'jr:l:x',
      'jr:z:' + packId(A) + ':' + packId(B),
      'jr:x:' + packId(A) + ':1',
    ])
      expect(parseJoinData(d)).toBeNull();
  });
});

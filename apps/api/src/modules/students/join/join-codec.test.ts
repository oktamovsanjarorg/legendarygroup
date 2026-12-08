import { describe, expect, it } from 'vitest';
import {
  familyData,
  joinData,
  packId,
  parseFamilyData,
  parseJoinData,
  unpackId,
} from './join-codec.js';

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

  it('T-232 jf: — ≤ 64 bayt, toʻgʻri ochiladi, buzilgani null', () => {
    const g = '0192f0a1-7b2c-7d3e-8f40-a1b2c3d4e5f6';
    const st = '0192f0a1-7b2c-7d3e-8f40-a1b2c3d4e5f7';
    const all = [
      familyData.undoGuardian(g),
      familyData.guardianIsStudent(g, st),
      familyData.undoStudent(st),
      familyData.studentIsGuardian(st),
    ];
    expect(all.every((d) => Buffer.byteLength(d) <= 64)).toBe(true);
    expect(all.map(parseFamilyData)).toEqual([
      { op: 'undoGuardian', guardianId: g },
      { op: 'guardianIsStudent', guardianId: g, studentId: st },
      { op: 'undoStudent', studentId: st },
      { op: 'studentIsGuardian', studentId: st },
    ]);
    expect(parseFamilyData('jf:u:xyz')).toBeNull();
    expect(parseFamilyData(all[0]!.replace('jf', 'jr'))).toBeNull();
    expect(parseFamilyData(`${all[2]!}:extra`)).toBeNull();
  });
});

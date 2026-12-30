import { describe, expect, it } from 'vitest';
import { FRESH_DAYS, type PersonTagInput, personTags } from './tags.js';

const base: PersonTagInput = {
  debtor: false,
  free: false,
  left: false,
  linked: true,
  parentOnBot: true,
  joinedOn: '2026-10-01',
  today: '2026-12-29',
};
const tags = (over: Partial<PersonTagInput>) => personTags({ ...base, ...over });

describe('T-561: Xabarlar filtridagi teglar', () => {
  it('hammasi joyida — teg yoʻq; har holat oʻz tegini beradi', () => {
    expect(tags({})).toEqual([]);
    expect(tags({ debtor: true, linked: false, parentOnBot: false, free: true })).toEqual([
      'debtor',
      'unlinked',
      'noParent',
      'free',
    ]);
  });

  it(`«yangi» — ${FRESH_DAYS} kungacha, ertaga keladigan ham; guruhsiz — yoʻq`, () => {
    expect(tags({ joinedOn: '2026-12-15' })).toEqual(['fresh']);
    expect(tags({ joinedOn: '2026-12-30' })).toEqual(['fresh']);
    expect(tags({ joinedOn: '2026-12-14' })).toEqual([]);
    expect(tags({ joinedOn: null })).toEqual([]);
  });

  it('ketgan: ulanmagan, ota-onasiz va yangi deyilmaydi, qarzi qoladi', () => {
    const left = { left: true, linked: false, parentOnBot: false, joinedOn: '2026-12-28' };
    expect(tags({ ...left, debtor: true })).toEqual(['debtor', 'left']);
  });
});

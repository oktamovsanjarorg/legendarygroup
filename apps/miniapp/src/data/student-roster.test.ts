import { describe, expect, it } from 'vitest';
import {
  CHEM1,
  CHEM2,
  ENG,
  NINE,
  ROSTER,
  ROSTER_DEBTS,
  ROSTER_FANS,
  rosterMock,
} from '../screens/staff/roster-mock.js';
import {
  fanOptions,
  groupPills,
  hiddenFilters,
  matchesSearch,
  pickArchive,
  pickFan,
  pickGroup,
  ROSTER_START,
  type RosterFilters,
  rosterView,
  toggleMark,
} from './student-roster.js';

const input = {
  students: ROSTER,
  debts: ROSTER_DEBTS,
  byPhone: new Set<string>(),
  fans: ROSTER_FANS,
};
const view = (f: Partial<RosterFilters>, over: Partial<typeof input> = {}) =>
  rosterView({ ...input, ...over }, { ...ROSTER_START, ...f });
const ids = (f: Partial<RosterFilters>, over: Partial<typeof input> = {}) =>
  view(f, over)
    .shown.map((s) => s.id)
    .join('');

describe('MS-04 qidiruv (imlo normalizatsiyasi, telefon, kod)', () => {
  it("oʻ / o' / o‘ / katta harf va soʻzlar tartibi farqsiz", () => {
    for (const q of ["o'rinboy", 'oʻrinboy', 'o‘rinboy', "O'RINBOY", 'malika oʻrin'])
      expect(ids({ q })).toBe('h');
  });

  it('telefon boʻlagi (≥ 4 raqam, boʻsh joy bilan ham) va kod', () => {
    for (const q of ['93 555', '+998 93 555 00 11', '0011']) expect(ids({ q })).toBe('d');
    expect(ids({ q: 'lg-10012' })).toBe('a');
    expect(ids({ q: '10012' })).toBe('a');
    const s = rosterMock({ id: 'x', code: 'LG-10001', phones: ['+998912007777'] });
    expect(matchesSearch(s, '777')).toBe(false);
  });

  it('ikkinchi ota-onaning toʻliq raqami — server topgani ham chiqadi', () => {
    expect(ids({ q: '90 777 77 77' })).toBe('');
    expect(ids({ q: '90 777 77 77' }, { byPhone: new Set(['b']) })).toBe('b');
  });
});

describe('MS-04 ajratish va sonlar (T-566)', () => {
  it('guruh tugmalari: qisqa nom, tartib bilan; oʻquvchisi yoʻq guruh nomga taʼsir qilmaydi', () => {
    expect(view({}).groups).toEqual([
      { id: 'm9', short: '9-A', count: 2 },
      { id: 'b1', short: 'B1', count: 2 },
      { id: 'k1', short: '1-guruh', count: 3 },
      { id: 'k2', short: '2-guruh', count: 2 },
    ]);
    const twins = groupPills([
      rosterMock({ id: 'x', groups: [CHEM1, { id: 'f1', name: 'Fizika (1-guruh)' }] }),
    ]);
    expect(twins.map((g) => g.short)).toEqual(['Fizika (1-guruh)', 'Kimyo (1-guruh)']);
  });

  it('son bosilganda chiqadigan qatorlar soniga teng, guruh ichida ham', () => {
    for (const groupId of [null, CHEM1.id, CHEM2.id, ENG.id, NINE.id]) {
      const base = view({ groupId });
      for (const mark of ['debt', 'noParent'] as const)
        expect(view({ groupId, marks: [mark] }).shown).toHaveLength(base.marks[mark]);
    }
    expect(view({}).marks).toEqual({ debt: 3, noParent: 3, noGroup: 1 });
    expect(ids({ marks: ['noGroup'] })).toBe('h');
  });

  it('ikkita belgi birga: qarzdor va ota-onasi botda yoʻq', () => {
    expect(ids({ marks: ['debt', 'noParent'] })).toBe('ef');
  });

  it('tartib: qarzi koʻp birinchi, qarzi yoʻqlar ism tartibida', () => {
    expect(ids({ sort: 'debt' })).toBe('edfabcgh');
    expect(ROSTER.map((s) => s.id).join('')).toBe('abcdefgh');
  });

  it('fan: yorliqdan, takrorsiz; tanlansa faqat shu fandagi guruhlar', () => {
    expect(ROSTER_FANS.map((x) => x.name)).toEqual(['Kimyo', 'Matematika']);
    const v = view({ fan: 'kimyo' });
    expect(v.groups.map((g) => g.id)).toEqual(['k1', 'k2']);
    expect(v.shown.map((s) => s.id).join('')).toBe('abcef');
    expect(v.total).toBe(5);
  });

  it('fan yorligʻi hech qayerda yoʻq: kurslar, bittagina kurs — filtr emas', () => {
    const g = (id: string, course: string) => ({
      id,
      subject: null,
      course: { id: course, name: course },
    });
    expect(fanOptions([g('1', 'Kimyo'), g('2', 'Kimyo')])).toEqual([]);
    expect(fanOptions([g('1', 'Kimyo'), g('2', 'Fizika')]).map((x) => x.name)).toEqual([
      'Fizika',
      'Kimyo',
    ]);
  });
});

describe('MS-04 tanlovlar bir-biriga xalaqit bermaydi', () => {
  it('guruh va «Guruhsiz» birga qolmaydi', () => {
    const none = toggleMark({ ...ROSTER_START, groupId: 'k1', fan: 'kimyo' }, 'noGroup');
    expect(none).toMatchObject({ groupId: null, fan: null, marks: ['noGroup'] });
    expect(pickGroup(none, 'k1')).toMatchObject({ groupId: 'k1', marks: [] });
    expect(toggleMark(none, 'noGroup').marks).toEqual([]);
  });

  it('fan almashsa guruh tozalanadi; arxiv toʻliq ochiladi, qidiruv qoladi', () => {
    const f: RosterFilters = {
      ...ROSTER_START,
      q: 'ali',
      groupId: 'k1',
      marks: ['debt', 'noParent'],
      sort: 'code',
    };
    expect(pickFan(f, 'matematika')).toMatchObject({ groupId: null, fan: 'matematika' });
    expect(pickArchive(f, true)).toEqual({
      ...ROSTER_START,
      q: 'ali',
      sort: 'code',
      archived: true,
    });
    expect(hiddenFilters(pickArchive(f, true))).toBe(2);
    expect(hiddenFilters(ROSTER_START)).toBe(0);
  });
});

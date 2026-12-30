import { describe, expect, it } from 'vitest';
import { fullInbox, G10, idOf } from './chat-mock.js';
import { dayLabel, givenName, listWhen, parentOf } from './format.js';
import { EMPTY_FILTER, filterInbox, searchInbox } from './inbox-model.js';

const TODAY = '2026-12-29';
const { items, groups } = fullInbox;
const names = (rows: readonly { name: string }[]) => rows.map((x) => x.name);
const groupName = (id: string) => groups.find((g) => g.id === id)?.name;

describe('Xabarlar roʻyxati: papka, filtr, tartib (T-562)', () => {
  it('oxirgi xabari yangisi tepada, yozishmasi yoʻq — pastda; ulanmagan faqat oʻz tegi bilan', () => {
    const all = filterInbox(items, EMPTY_FILTER);
    expect(all[0]?.name).toBe('Nodira Rahimova');
    expect(all.at(-1)?.name).toContain('Gulchehraxon');
    expect(names(all)).not.toContain('Saidov Olim');
    expect(names(filterInbox(items, { ...EMPTY_FILTER, tags: ['unlinked'] }))).toEqual([
      'Saidov Olim',
    ]);
  });

  it('papkalar: javob kutayotganlar, oʻquvchilar, ota-onalar, yetib bormagan', () => {
    const of = (folder: 'unread' | 'students' | 'parents' | 'undelivered') =>
      filterInbox(items, { ...EMPTY_FILTER, folder });
    expect(of('unread')).toHaveLength(3);
    expect(of('students').every((x) => x.role === 'student')).toBe(true);
    expect(of('parents').every((x) => x.role === 'guardian')).toBe(true);
    expect(names(of('undelivered'))).toEqual(['Tursunova Feruza']);
  });

  it('guruh va ism tartibi', () => {
    const rows = filterInbox(items, { ...EMPTY_FILTER, groupId: G10, sort: 'name' });
    expect(names(rows)).toEqual(['Aliyev Anvar', 'Rahimov Sardor', 'Tursunova Feruza']);
  });

  it('qidiruv: ism, farzand va guruh shu yerda; telefon — server topgani; apostrof farqi yoʻq', () => {
    const find = (q: string, remote: string[] = []) =>
      names(searchInbox(items, q, groupName, new Set(remote)));
    expect(find("to'rayeva")).toEqual(['Toʻrayeva Nargiza']);
    expect(find('bekzod')).toEqual(['Nodira Rahimova', 'Toʻrayeva Nargiza']);
    expect(find('huquq feruza')).toEqual(['Tursunova Feruza']);
    expect(find('901112233', [idOf(5)])).toEqual(['Aliyev Jasur']);
  });
});

describe('Vaqt va kimning ota-onasi (T-562)', () => {
  it('bugun — soat, shu hafta — hafta kuni, eskisi — sana', () => {
    expect(listWhen('2026-12-29T11:20:00Z', TODAY)).toBe('16:20');
    expect(listWhen('2026-12-28T13:05:00Z', TODAY)).toBe('Du');
    expect(listWhen('2026-12-20T09:00:00Z', TODAY)).toBe('20-dekabr');
    expect(dayLabel('2026-12-29T01:00:00Z', TODAY)).toBe('Bugun');
    expect(dayLabel('2025-12-01T05:00:00Z', TODAY)).toBe('1-dekabr 2025');
  });

  it('ism «Familiya Ism» tartibidan olinadi, teskari yozilgani ham', () => {
    expect(givenName('Karimov Bekzod')).toBe('Bekzod');
    expect(givenName('Nodira Rahimova')).toBe('Nodira');
    expect(givenName('Karimov Bekzod Anvarovich')).toBe('Bekzod');
    expect(givenName('Malika')).toBe('Malika');
    expect(parentOf(['Karimov Bekzod', 'Karimova Malika'])).toBe('Bekzod va Malikaning ota-onasi');
    expect(parentOf([])).toBe('ota-ona');
  });
});

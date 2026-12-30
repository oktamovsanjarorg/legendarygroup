import { describe, expect, it } from 'vitest';
import { nameKey, sameName } from './names.js';
import { createStudentMatcher, type MatchStudent, type OutsideStudent } from './student-match.js';

const st = (id: string, fullName: string, ...codes: number[]): MatchStudent => ({
  id,
  fullName,
  codes,
});
const other = (s: MatchStudent, o: Partial<OutsideStudent> = {}): OutsideStudent => ({
  ...s,
  groups: ['Kimyo 2'],
  archived: false,
  canAdd: true,
  ...o,
});

const run = (
  roster: readonly MatchStudent[],
  row: { code: number | null; name: string },
  outside: readonly OutsideStudent[] = [],
) => {
  const m = createStudentMatcher(roster, outside)(row);
  if (m.type === 'unmatched') return m.reason;
  const how = m.type === 'suggested' ? `?${m.why}` : m.type === 'matched' ? m.by : 'outside';
  return `${m.student.id}:${how}`;
};

describe('BR-35: bir xil ism turlicha yozilgan', () => {
  const same = (a: string, b: string) => sameName(nameKey(a), nameKey(b));

  it.each([
    ['Toʻrayev Bekzod', 'Turaev Bekzod'],
    ['Gʻaniyev Oybek', 'Ganiev Oibek'],
    ['Qoʻchqorov Sardor', 'Kuchkorov Sardor'],
    ['Xolmatova Dilnoza', 'Holmatova Dilnoza'],
    ['Sultonov Jasur', 'Sultonev Jasur'],
    ['Yusupova Madina', 'Yusupeva Madina'],
    ['Abdullayev Muhammad', 'Abdullaev Muhamad'],
    ['Мирзаев Отабек', 'Mirzayev Otabek'],
    ['Ergashev Ulugʻbek', 'ERGASHOV ULUGBEK'],
    ['Saidova Sevinch Anvarovna', 'Sevinch Saidova'],
  ])('%s = %s', (a, b) => expect(same(a, b)).toBe(true));

  it.each([
    ['Qodirov Hasan', 'Qodirov Husan'],
    ['Aliyev Aziz', 'Aliyeva Aziza'],
    ['Karimov Akmal', 'Karimov Akbar'],
    ['Nazarov Ali', 'Nazirov Ali'],
    ['Aliyev Ali Valiyevich', 'Aliyev Ali Karimovich'],
  ])('%s ≠ %s', (a, b) => expect(same(a, b)).toBe(false));
});

describe('BR-35: 2a — ism bir xil va bitta bola', () => {
  const roster = [st('a', 'Qoʻchqorov Sardor', 11), st('b', 'Tursunov Bobur', 12)];

  it('kodi mos kelmasa ham, guruhi boshqa boʻlsa ham oʻzi topiladi', () => {
    expect(run(roster, { code: 12, name: 'Sardor Kuchkorov' })).toBe('a:exact_name');
    const elsewhere = [other(st('c', 'Nazarova Laylo', 13))];
    expect(run(roster, { code: 99, name: 'Nazarova Laylo' }, elsewhere)).toBe('c:exact_name');
  });

  it('hech qaysi guruhda boʻlmagan oʻquvchi — xodim tasdiqlaydi', () => {
    const alone = [other(st('c', 'Nazarova Laylo', 13), { groups: [] })];
    expect(run(roster, { code: 13, name: 'Nazarova Laylo' }, alone)).toBe('c:outside');
  });

  it('kod boshqa ustozdagi adashiniki — soʻraladi', () => {
    const foreign = [other(st('f', 'Tursunov Bobur', 500), { canAdd: false, foreign: true })];
    expect(run(roster, { code: 500, name: 'Tursunov Bobur' }, foreign)).toBe('b:?code');
  });
});

describe('BR-35: 2b — kod mos, ism oʻxshash', () => {
  const roster = [
    st('r', 'Rahimov Jahongir', 21),
    st('s', 'Sobirova Kamola', 22),
    st('h', 'Qodirov Hasan', 23),
    st('a', 'Ergashev Akmal', 24),
    st('z', 'Aliyev Aziz', 25),
    st('v', 'Karimov Anvar', 26),
  ];

  it('oʻzi yoziladi', () => {
    expect(run(roster, { code: 21, name: 'Raximov Jaxongirbek' })).toBe('r:?name');
    expect(run(roster, { code: 21, name: 'Rahmonov Jahongir' })).toBe('r:?name');
    expect(run(roster, { code: 21, name: 'Raxmiov Jahongir' })).toBe('r:code');
    expect(run(roster, { code: 22, name: 'Sobirova Komola' })).toBe('s:code');
    expect(run(roster, { code: 23, name: 'Qodirov Husan' })).toBe('h:code');
  });

  it('shu ismga yaqinroq boshqa bola bor — soʻraladi', () => {
    const twins = [...roster, st('h2', 'Qodirov Husayn', 27)];
    expect(run(twins, { code: 23, name: 'Qodirov Husain' })).not.toBe('h:code');
  });

  it('boshqa ism yoki jins — soʻraladi', () => {
    expect(run(roster, { code: 24, name: 'Ergashev Akbar' })).toBe('a:?name');
    expect(run(roster, { code: 25, name: 'Aliyeva Aziza' })).toBe('z:?name');
    expect(run(roster, { code: 26, name: 'Karimov Aziz' })).toBe('v:?name');
  });
});

describe('BR-35: 2c — bitta harf xato, kodi yoʻq', () => {
  const roster = [
    st('m', 'Mamatqulov Doniyor', 31),
    st('s', 'Shodmonova Zilola', 32),
    st('h', 'Qodirov Hasan', 33),
    st('n', 'Nazarov Ulugbek', 34),
  ];

  it.each([
    ['Mamatqulv Doniyor', 'm:near'],
    ['Mamatqulovv Doniyor', 'm:exact_name'],
    ['Mamtaqulov Doniyor', 'm:near'],
    ['Doniyor Mamadqulov', 'm:near'],
    ['Shodmonova Zilola', 's:exact_name'],
  ])('%s', (name, expected) => {
    expect(run(roster, { code: null, name })).toBe(expected);
  });

  it('qisqa familiyada bir harf farqi — boshqa familiya boʻlishi mumkin', () => {
    const short = [st('k', 'Hakimov Doniyor')];
    expect(run(short, { code: null, name: 'Halimov Doniyor' })).toBe('k:?name');
  });

  it('notoʻgʻri (hech kimniki emas) kod xalaqit bermaydi', () => {
    expect(run(roster, { code: 999, name: 'Shodmnova Zilola' })).toBe('s:near');
  });

  it('aka-uka, opa-singil va boshqa familiya — soʻraladi', () => {
    expect(run(roster, { code: null, name: 'Qodirov Husan' })).toBe('h:?name');
    expect(run(roster, { code: null, name: 'Shodmonova Dilola' })).toBe('s:?name');
    expect(run(roster, { code: null, name: 'Nazirov Ulugbek' })).toBe('n:?name');
    expect(run(roster, { code: null, name: 'Nazarova Ulugbek' })).toBe('n:?name');
  });

  it('kod boshqa bolaniki — soʻraladi', () => {
    expect(run(roster, { code: 33, name: 'Mamatqulv Doniyor' })).toBe('m:?code');
  });

  it('ikki nomzod teng — taxmin qilinmaydi', () => {
    const two = [...roster, st('m2', 'Mamatqulovv Doniyor')];
    expect(run(two, { code: null, name: 'Mamatqulv Doniyor' })).not.toContain(':exact_name');
  });
});

describe('BR-35: 3 — adashlar', () => {
  const roster = [st('n1', 'Karimova Nilufar', 41), st('n2', 'Karimova Nilufar', 42)];

  it('kod ajratsa — oʻsha, ajratmasa — ikkalasi taklif qilinadi', () => {
    expect(run(roster, { code: 42, name: 'Karimova Nilufar' })).toBe('n2:code');
    expect(run(roster, { code: null, name: 'Karimova Nilufar' })).toBe('AMBIGUOUS_NAME');
  });

  it('otasining ismi ajratsa — oʻsha', () => {
    const named = [st('x', 'Aliyev Ali Valiyevich'), st('y', 'Aliyev Ali Karimovich')];
    expect(run(named, { code: null, name: 'Aliyev Ali Karimovich' })).toBe('y:exact_name');
  });

  it('kodi mos adashlar ikki guruhda boʻlsa ham bitta qidiruvda', () => {
    const elsewhere = [other(st('n3', 'Karimova Nilufar', 43))];
    expect(run(roster, { code: null, name: 'Karimova Nilufar' }, elsewhere)).toBe('AMBIGUOUS_NAME');
    expect(run(roster, { code: 43, name: 'Karimova Nilufar' }, elsewhere)).toBe('n3:code');
  });
});

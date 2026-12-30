import { describe, expect, it } from 'vitest';
import { nameKey, sameName } from './names.js';
import { createStudentMatcher, type MatchStudent, type OutsideStudent } from './student-match.js';

const st = (id: string, fullName: string, ...codes: number[]): MatchStudent => ({
  id,
  fullName,
  codes,
});
const roster = [
  st('ali', 'Aliyev Ali', 101, 10001),
  st('vali', 'Valiyev Vali', 102, 10002),
  st('hasan', 'Qodirov Hasan', 103, 10003),
  st('uktam', 'Oʻrinov Oʻktam Olimovich', 104, 10004),
  st('n1', 'Karimova Nilufar', 105, 10005),
  st('n2', 'Karimova Nilufar', 106, 10006),
];
const away = (s: MatchStudent, o: Partial<OutsideStudent> = {}): OutsideStudent => ({
  ...s,
  groups: ['Kimyo 1'],
  archived: false,
  canAdd: true,
  ...o,
});
const outside = [
  away(st('sami', 'Samiyev Sami', 201)),
  away(st('old', 'Eski Oʻquvchi', 202), { archived: true, groups: [] }),
  away(st('ali-old', 'Aliyev Ali', 203), { archived: true, groups: [] }),
];
const match = createStudentMatcher(roster, outside);
const short = (code: number | null, name: string) => {
  const m = match({ code, name });
  if (m.type === 'unmatched') return m.reason;
  const how = m.type === 'suggested' ? `?${m.why}` : m.type === 'matched' ? m.by : 'outside';
  return `${m.student.id}:${how}`;
};

describe('BR-35: ism solishtirish', () => {
  it('kirill, apostrof, x/h va q/k farqi, soʻzlar tartibi — bitta odam', () => {
    const same = (a: string, b: string) => sameName(nameKey(a), nameKey(b));
    expect(same('Қодиров Ҳасан', 'Qodirov Hasan')).toBe(true);
    expect(same('Кодиров Хасан', 'Qodirov Hasan')).toBe(true);
    expect(same('ЎРИНОВ ЎКТАМ', "O'rinov O`ktam")).toBe(true);
    expect(same('  hasan   QODIROV ', 'Qodirov Hasan')).toBe(true);
    expect(same('Юсупова Феруза', 'Yusupova Feruza')).toBe(true);
    expect(same('Aliyev Ali', 'Aliyev Vali')).toBe(false);
    expect(same('', '')).toBe(false);
  });

  it('otasining ismi bittasida boʻlsa — mos; ikkalasida har xil boʻlsa — boshqa odam', () => {
    const same = (a: string, b: string) => sameName(nameKey(a), nameKey(b));
    expect(same('Aliyev Ali Valiyevich', 'Aliyev Ali')).toBe(true);
    expect(same('Aliyev Ali Vali oʻgʻli', 'Ali Aliyev')).toBe(true);
    expect(same('Aliyev Ali Valiyevich', 'Aliyev Ali Karimovich')).toBe(false);
  });
});

describe('BR-35: kod va ism birga solishtiriladi', () => {
  it('ikkalasi ham bir odamniki yoki faqat bittasi yozilgan — oʻzi topiladi', () => {
    expect(short(101, 'Aliyev Ali')).toBe('ali:code');
    expect(short(101, '')).toBe('ali:code');
    expect(short(null, 'Vali Valiyev')).toBe('vali:exact_name');
    expect(short(null, 'Ўринов Ўктам')).toBe('uktam:exact_name');
    // Kodi bazada yoʻq, ismi aniq
    expect(short(999, 'Valiyev Vali')).toBe('vali:exact_name');
    // Kod shu odamning arxivdagi eski yozuviniki — zid emas
    expect(short(203, 'Aliyev Ali')).toBe('ali:exact_name');
  });

  it('kod boshqa odamniki — jimgina yozilmaydi, ismi boʻyicha taklif', () => {
    expect(short(102, 'Aliyev Ali')).toBe('ali:?code');
    expect(short(201, 'Aliyev Ali')).toBe('ali:?code');
    expect(short(102, 'Umuman Boshqa')).toBe('vali:?code');
  });

  it('ismi biroz boshqacha — kodi mos boʻlsa ham tasdiqlash kerak (aka-uka boʻlishi mumkin)', () => {
    expect(short(103, 'Qodirov Husan')).toBe('hasan:?name');
    expect(short(null, 'Valiyev Valijon')).toBe('vali:?name');
  });

  it('bir xil ismli ikki oʻquvchi: kodi bor — oʻsha, kodsiz — taxmin qilinmaydi', () => {
    expect(short(106, 'Karimova Nilufar')).toBe('n2:code');
    expect(short(null, 'Karimova Nilufar')).toBe('AMBIGUOUS_NAME');
    expect(short(101, 'Karimova Nilufar')).toBe('AMBIGUOUS_NAME');
  });

  it('roʻyxatda yoʻq: boshqa guruhda va arxivda ekani aytiladi, umuman yoʻq — topilmadi', () => {
    expect(short(null, 'Sami Samiyev')).toBe('sami:outside');
    expect(short(101, 'Samiyev Sami')).toBe('sami:outside');
    expect(short(202, 'Eski Oʻquvchi')).toBe('old:outside');
    expect(short(null, 'Umuman Boshqa')).toBe('STUDENT_NOT_FOUND');
    expect(short(777, '')).toBe('STUDENT_NOT_FOUND');
  });
});

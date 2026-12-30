import type { Invoice, LessonDto } from '@lg/contracts';
import { describe, expect, it } from 'vitest';
import {
  aboutText,
  childSummary,
  monthText,
  owedMonths,
  owedOf,
  owedText,
  todayLesson,
} from './child-home.js';
import type { FamilyLesson } from './family-lessons.js';

const lesson = (date: string, over: Partial<LessonDto> = {}) =>
  ({
    id: date,
    date,
    startTime: '09:00',
    endTime: '10:30',
    status: 'scheduled',
    kind: 'regular',
    group: { id: 'g1', name: '9-A' },
    teacher: null,
    room: null,
    isSubstitute: false,
    ...over,
  }) as LessonDto;
const inv = (period: string, status: Invoice['status'], dueDate = `${period}-10`) =>
  ({ id: period, period, dueDate, total: '800000', status }) as Invoice;
const G = [{ id: 'g1', name: '9-A' }];

describe('T-564: qarz kartasi matni (BR-20)', () => {
  it('faqat toʻlanmagan va qisman toʻlangan oylar; eng eski muddat', () => {
    const owed = owedOf([
      inv('2026-12', 'open'),
      inv('2026-10', 'paid'),
      inv('2026-11', 'partially_paid'),
      inv('2026-09', 'void'),
    ]);
    expect(owed).toEqual({ from: '2026-11', to: '2026-12', dueDate: '2026-11-10' });
    expect(owed && owedMonths(owed)).toBe('noyabr — dekabr');
    expect(owedOf([inv('2026-10', 'paid')])).toBeNull();
  });

  it.each([
    ['2026-12-26', 'Dekabr uchun · 16 kun oʻtdi'],
    ['2026-12-11', 'Dekabr uchun · 1 kun oʻtdi'],
    ['2026-12-10', 'Dekabr uchun · bugun oxirgi kun'],
    ['2026-12-09', 'Dekabr uchun · 10-dekabrgacha'],
  ])('%s: «%s»', (today, text) => {
    expect(owedText({ from: '2026-12', to: '2026-12', dueDate: '2026-12-10' }, today)).toBe(text);
  });
});

describe('T-564: ism ostidagi qator', () => {
  // 2026-12-26 — shanba, 29 — seshanba, 31 — payshanba.
  const WEEK = [lesson('2026-12-26'), lesson('2026-12-29'), lesson('2026-12-31')];
  it('guruh, dars kunlari (hafta tartibida) va soati', () => {
    expect(aboutText(G as never, WEEK)).toBe('9-A · Se Pa Sh, 09:00');
  });
  it('soati har xil — faqat kunlar; bekor qilingan va qoʻshimcha dars kirmaydi', () => {
    const list = [
      lesson('2026-12-26'),
      lesson('2026-12-29', { startTime: '15:00' }),
      lesson('2026-12-30', { status: 'cancelled' }),
      lesson('2026-12-31', { kind: 'makeup' }),
    ];
    expect(aboutText(G as never, list)).toBe('9-A · Se Sh');
  });
  it('dars yoʻq — faqat guruh; ikki guruh — nomlari; guruhsiz — shunday deydi', () => {
    expect(aboutText(G as never, [])).toBe('9-A');
    expect(aboutText([...G, { id: 'g2', name: 'Ingliz' }] as never, WEEK)).toBe('9-A, Ingliz');
    expect(aboutText([], [])).toBe('Hozircha guruhi yoʻq');
  });
});

it('T-564: bugungi dars — ketayotgani, keyingisi, boʻlmasa oxirgi tugagani', () => {
  const l = (id: string, phase: FamilyLesson['phase'], date = '2026-12-26') =>
    ({ id, phase, date }) as FamilyLesson;
  const pick = (...list: FamilyLesson[]) => todayLesson(list, '2026-12-26')?.id;
  expect(pick(l('a', 'past'), l('b', 'now'), l('c', 'ahead'))).toBe('b');
  expect(pick(l('a', 'past'), l('c', 'ahead'))).toBe('c');
  expect(pick(l('a', 'past'), l('b', 'past'))).toBe('b');
  expect(pick(l('x', 'ahead', '2026-12-29'))).toBeUndefined();
});

describe('T-564: oy davomati xulosasi', () => {
  const days = (...statuses: string[]) => statuses.map((status) => ({ status })) as never;
  it('kechikkan — kelgan hisobida; sababli va belgisiz kun darslar soniga kirmaydi', () => {
    expect(monthText(days('present', 'late', 'absent', 'excused', 'none'))).toEqual({
      headline: '3 darsdan 2 tasida qatnashdi',
      hint: '1 marta kechikdi (K), 1 marta sababli kelmadi (S)',
    });
  });
  it('hali belgi yoʻq — xulosa ham yoʻq', () => {
    expect(monthText(days('none'))).toEqual({ headline: undefined, hint: undefined });
  });
});

it('T-564: moliyani koʻrish ruxsati yoʻq — qarz nol emas, nomaʼlum', () => {
  const s = childSummary({
    child: { id: 'c', fullName: 'Ali', groups: [] },
    now: new Date('2026-12-26T09:00:00Z'),
    lessons: [],
    attendance: [],
    ledger: null,
    invoices: [],
  });
  expect(s).toMatchObject({ debt: null, owed: null, months: [], paid: null });
});

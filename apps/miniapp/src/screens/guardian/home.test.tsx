import { miniappMessages as t } from '@lg/i18n';
import { TelegramProvider } from '@lg/ui-tg';
import { createFakeWebApp } from '@lg/ui-tg/testing';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { FamilyLesson } from '../../data/family-lessons.js';
import { type GuardianHomeProps, GuardianHomeView } from './home.js';
import { CHILDREN, HOME, HOME_NEWS, LESSON_TODAY, MONTH, NOW_MS, RESULTS, TODAY } from './mock.js';

afterEach(cleanup);
const h = t.childHome;
const s = t.simpleHome;
const n = t.attention;

const view = (over: Partial<GuardianHomeProps> = {}) => {
  const fns = {
    onSelect: vi.fn(),
    onPay: vi.fn(),
    onReceipt: vi.fn(),
    onPayments: vi.fn(),
    onChat: vi.fn(),
    onAbsence: vi.fn(),
    onResults: vi.fn(),
    onSchedule: vi.fn(),
    onSettings: vi.fn(),
    onTest: vi.fn(),
  };
  render(
    <TelegramProvider webApp={createFakeWebApp()}>
      <GuardianHomeView
        items={CHILDREN}
        selected="c1"
        today={TODAY}
        nowMs={NOW_MS}
        results={RESULTS}
        month={MONTH}
        home={HOME}
        {...fns}
        {...over}
      />
    </TelegramProvider>,
  );
  return fns;
};
const button = (name: string | RegExp) => screen.getByRole('button', { name });
const withLessons = (...lessons: FamilyLesson[]) =>
  view({ items: CHILDREN.map((c) => ({ ...c, lessons })) });

describe('MG-01 ota-ona bosh sahifasi (T-564)', () => {
  it('Q-42: oʻrin (reyting) va «Faollik» yoʻq', () => {
    view();
    expect(document.body.textContent).not.toMatch(/oʻrin|reyting|faollik/iu);
  });

  it('qarz bir marta aytiladi, «Toʻlash» yonida; avansda qizil karta yoʻq', () => {
    const f = view();
    expect(screen.getAllByText(/^800.000 soʻm$/u)).toHaveLength(1);
    expect(screen.queryByText(n.title)).toBeNull(); // serverdagi «qarz» yangiligi takrorlanmaydi
    expect(screen.getByText('Dekabr uchun · 16 kun oʻtdi')).toBeTruthy();
    fireEvent.click(button(h.pay));
    expect(f.onPay).toHaveBeenCalledOnce();
    cleanup();
    view({ selected: 'c2' });
    expect(screen.queryByRole('button', { name: h.pay })).toBeNull();
  });

  it('toʻrtta ish va sozlamalar — har biri oʻz sahifasiga', () => {
    const f = view();
    fireEvent.click(button(h.actions.absence));
    fireEvent.click(button(h.actions.chat));
    fireEvent.click(button(h.actions.results));
    fireEvent.click(button(h.actions.schedule));
    fireEvent.click(button(t.settings.title));
    for (const fn of [f.onAbsence, f.onChat, f.onResults, f.onSchedule, f.onSettings])
      expect(fn).toHaveBeenCalledOnce();
  });

  it.each([
    ['done', h.todayDone, h.notMarked],
    ['now', h.todayNow, '9-A matematika · 1-xona'],
    ['ahead', h.todayAhead, '9-A matematika · 1-xona'],
    ['present', h.marks.present, '9-A matematika · 1-xona'],
    ['late', h.todayLate, '12 daqiqa kechikdi · 9-A matematika · 1-xona'],
    ['absent', h.marks.absent, '9-A matematika · 1-xona'],
    ['excused', h.marks.excused, '9-A matematika · 1-xona'],
  ] as const)('koʻk karta, bugungi dars (%s): «%s»', (key, title, subtitle) => {
    withLessons(LESSON_TODAY[key]);
    expect(screen.getByText(title)).toBeTruthy();
    expect(screen.getByText(subtitle)).toBeTruthy();
    expect(screen.getByText('09:00–10:30')).toBeTruthy();
  });

  it('bugun dars yoʻq — keyingisi; umuman yoʻq — shunday deydi', () => {
    withLessons(LESSON_TODAY.next);
    expect(screen.getByText(t.familyLessons.next)).toBeTruthy();
    expect(screen.getByText('3 kundan keyin')).toBeTruthy();
    cleanup();
    withLessons();
    expect(screen.getByText(h.todayNoLesson)).toBeTruthy();
  });

  it('oxirgi baho — uy vazifasi sanasi bilan; test oʻrtachasi; bitta ustoz izohi', () => {
    view();
    expect(screen.getByText('87')).toBeTruthy();
    expect(screen.getByText('10-dekabr')).toBeTruthy();
    expect(screen.getByText('80%')).toBeTruthy();
    expect(screen.getAllByText(s.comment)).toHaveLength(1);
  });

  it('natijalar yuklanmagan — boʻlimlar chiqmaydi, ekran ishlayveradi', () => {
    view({ results: undefined, month: undefined, home: undefined });
    expect(screen.queryByText(s.grades)).toBeNull();
    expect(button(h.actions.chat)).toBeTruthy();
  });

  it('toʻlangan oy — cheki ochiladi; oy bosilsa — toʻlovlar', () => {
    const f = view();
    fireEvent.click(button(/Noyabr toʻlangan/));
    expect(f.onReceipt).toHaveBeenCalledWith('LG-2026-000418');
    fireEvent.click(button(/^Dek/));
    expect(f.onPayments).toHaveBeenCalledOnce();
  });
});

describe('T-260 yangiliklar (§B1)', () => {
  it('har biri oʻz ekraniga: kelmadi → natijalar, yangi natija → test, javob → chat', () => {
    const f = view({ home: HOME_NEWS });
    fireEvent.click(screen.getByText(n.absentToday));
    fireEvent.click(screen.getByText(n.newResult.replace('{title}', 'Oraliq test')));
    fireEvent.click(screen.getByText(n.centerReply));
    expect(f.onResults).toHaveBeenCalledOnce();
    expect(f.onTest).toHaveBeenCalledWith('tt');
    expect(f.onChat).toHaveBeenCalledOnce();
    // Yangi natija tepada aytildi — «Test» boʻlimida takrorlanmaydi.
    expect(screen.getAllByText('64%')).toHaveLength(1);
  });

  it('koʻk kartada «kelmadi» turgan boʻlsa, yangilikda takrorlanmaydi', () => {
    view({
      items: CHILDREN.map((c) => ({ ...c, lessons: [LESSON_TODAY.absent] })),
      home: HOME_NEWS,
    });
    expect(screen.getByText(h.marks.absent)).toBeTruthy();
    expect(screen.queryByText(n.absentToday)).toBeNull();
  });

  it('oxirgi test — foizi va guruh oʻrtachasi; bosilsa natijasi', () => {
    const f = view({ home: { ...HOME_NEWS, attention: [] } });
    expect(screen.getByText(s.groupAverage.replace('{n}', '70'))).toBeTruthy();
    fireEvent.click(screen.getByText('Oraliq test'));
    expect(f.onTest).toHaveBeenCalledWith('tt');
  });

  it('boshqa farzand tanlangan, uniki hali yuklanmagan — eskisining xabarlari chiqmaydi', () => {
    view({ home: HOME_NEWS, selected: 'c2' });
    expect(screen.queryByText(n.title)).toBeNull();
    expect(screen.queryByText('Oraliq test')).toBeNull();
  });
});

describe('T-535: farzandga berilgan test', () => {
  const assigned = (over: object) => ({
    testId: 'a',
    title: '5-mavzu: kasrlar',
    questionCount: 20,
    closesAt: '2026-12-26T15:00:00Z',
    status: 'not_started' as const,
    ...over,
  });

  it('nomi, savollar soni, muddati va ishlagan-ishlamagani; bosilmaydi (javob koʻrinmaydi)', () => {
    view({
      home: {
        ...HOME,
        assignedTests: [
          assigned({}),
          assigned({ testId: 'b', title: 'DTM', closesAt: null, status: 'done' }),
        ],
      },
    });
    expect(screen.getByText('20 savol · bugun 20:00 gacha')).toBeTruthy();
    expect(screen.getByText(s.testNotStarted)).toBeTruthy();
    expect(screen.getByText('20 savol')).toBeTruthy();
    expect(screen.getByText(s.testDone)).toBeTruthy();
    expect(screen.queryByRole('button', { name: /kasrlar/ })).toBeNull();
  });

  it('ochiq test yoʻq yoki server hali eski — boʻlim chiqmaydi', () => {
    view({ home: { ...HOME, assignedTests: undefined } });
    expect(screen.queryByText(s.test)).toBeNull();
  });
});

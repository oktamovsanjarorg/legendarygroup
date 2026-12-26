import { miniappMessages as t } from '@lg/i18n';
import { TelegramProvider } from '@lg/ui-tg';
import { createFakeWebApp } from '@lg/ui-tg/testing';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { GuardianHome } from '@lg/contracts';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CHILDREN } from './mock.js';
import type { ChildResults } from './results.js';
import { SimpleHomeView } from './simple-home.js';

afterEach(cleanup);
const s = t.simpleHome;
const at = (iso: string) => new Date(iso);

const RESULTS: ChildResults = {
  month: [] as never,
  grades: [
    { id: 'g1', date: at('2026-11-10T07:00:00Z'), kind: 'homework', value: '87' },
    { id: 'g2', date: at('2026-11-05T07:00:00Z'), kind: 'activity', value: '60' },
    { id: 'g3', date: at('2026-11-01T07:00:00Z'), kind: 'homework', value: '50' },
  ],
  comments: [
    { id: 'c', date: at('2026-11-10T07:00:00Z'), text: 'Kasrlarni takrorlasin', teacher: 'Ustoz' },
  ],
  tests: [{ id: 't', name: 'Oraliq test', date: at('2026-11-08T07:00:00Z'), percent: 72 }],
  progress: [],
  standing: { attendance: 92, attendanceDelta: 4, tests: 72 },
};

const view = (over: Partial<Parameters<typeof SimpleHomeView>[0]> = {}) => {
  const fns = {
    onPay: vi.fn(),
    onChat: vi.fn(),
    onAbsence: vi.fn(),
    onSelect: vi.fn(),
    onCharts: vi.fn(),
    onResult: vi.fn(),
  };
  render(
    <TelegramProvider webApp={createFakeWebApp()}>
      <SimpleHomeView
        items={CHILDREN}
        selected="c1"
        results={RESULTS}
        nowMs={Date.parse('2026-12-26T16:40:00+05:00')}
        {...fns}
        {...over}
      />
    </TelegramProvider>,
  );
  return fns;
};

describe('42-band: ota-ona — bitta oddiy ekran', () => {
  it('reytingsiz: davomat ↑, oxirgi 3 natija, ustoz izohi, qarz, «Ustozga yozish»', () => {
    const f = view();
    expect(screen.getByRole('heading', { name: 'Aliyeva Madina' })).toBeTruthy();
    expect(screen.queryByText(/oʻrin/)).toBeNull(); // reyting ota-onaga koʻrinmaydi
    expect(screen.getByText('92%')).toBeTruthy();
    expect(screen.getByText(s.up)).toBeTruthy();
    expect(screen.getByText('87')).toBeTruthy();
    expect(screen.getByText('Oraliq test')).toBeTruthy();
    expect(screen.queryByText('50')).toBeNull(); // faqat oxirgi 3 ta
    expect(screen.getByText('Kasrlarni takrorlasin')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: t.childHome.pay }));
    fireEvent.click(screen.getByRole('button', { name: s.chat }));
    fireEvent.click(screen.getByRole('button', { name: s.absence }));
    fireEvent.click(screen.getByRole('button', { name: s.charts }));
    expect(
      [f.onPay, f.onChat, f.onAbsence, f.onCharts].every((x) => x.mock.calls.length === 1),
    ).toBe(true);
  });

  it('qarz yoʻq (avans) — qizil qator yoʻq; natija hali yuklanmagan — bloklar chiqmaydi', () => {
    view({ selected: 'c2', results: undefined });
    expect(screen.queryByRole('button', { name: t.childHome.pay })).toBeNull();
    expect(screen.queryByText(s.grades)).toBeNull();
    expect(screen.getByRole('button', { name: s.chat })).toBeTruthy();
  });
});

const HOME: GuardianHome = {
  studentId: 'c1',
  attention: [
    { kind: 'debt', amount: '150000', dueDate: '2026-12-20' },
    { kind: 'absent_today', groupName: 'IELTS-1' },
    { kind: 'new_result', testId: 'tt', title: 'Mock', percent: 64 },
    { kind: 'center_reply', at: '2026-12-17T09:00:00Z', text: 'Ertaga kelinglar' },
  ],
  lastTest: { testId: 'tt', title: 'Mock', date: '2026-12-16', percent: 64, groupAverage: 70 },
};
const at_ = t.attention;

describe('T-260 Diqqat kartasi va oxirgi test (MG-01, §B1)', () => {
  it('har band oʻz ekraniga: qarz → Toʻlash, kelmadi → natijalar, yangi natija → test, javob → chat', () => {
    const f = view({ home: HOME });
    const card = screen.getByRole('region', { name: at_.title });
    expect(card).toBeTruthy();
    fireEvent.click(screen.getByText(/^Qarz: 150.000/));
    fireEvent.click(screen.getByText(at_.absentToday));
    fireEvent.click(screen.getByText(at_.newResult.replace('{title}', 'Mock')));
    fireEvent.click(screen.getByText(at_.centerReply));
    expect(f.onPay).toHaveBeenCalledTimes(1);
    expect(f.onCharts).toHaveBeenCalledTimes(1);
    expect(f.onResult).toHaveBeenCalledWith('tt');
    expect(f.onChat).toHaveBeenCalledTimes(1);
  });

  it('oxirgi test — foiz va oʻrtachadan past (↓); Q-42: oʻrin yoʻq', () => {
    const f = view({ home: { ...HOME, attention: [] }, results: undefined });
    expect(screen.queryByRole('region', { name: at_.title })).toBeNull();
    expect(screen.getByText('64%')).toBeTruthy();
    expect(screen.getByText(s.belowAverage, { exact: false })).toBeTruthy();
    fireEvent.click(screen.getByText(s.lastTest));
    expect(f.onResult).toHaveBeenCalledWith('tt');
  });

  it('boshqa farzand tanlangan, uniki hali yuklanmagan — eski bloklar chiqmaydi', () => {
    view({ home: HOME, selected: 'c2' });
    expect(screen.queryByRole('region', { name: at_.title })).toBeNull();
    expect(screen.queryByText(s.lastTest)).toBeNull();
  });
});

describe('T-535: «Test berildi»', () => {
  const assigned = (over: object) => ({
    testId: 'a',
    title: '5-mavzu: kasrlar',
    questionCount: 20,
    closesAt: '2026-12-26T15:00:00Z',
    status: 'not_started' as const,
    ...over,
  });

  it('nomi, savollar soni, muddati va farzand ishlagan-ishlamagani', () => {
    view({
      home: {
        ...HOME,
        assignedTests: [
          assigned({}),
          assigned({ testId: 'b', title: 'DTM', closesAt: null, status: 'done' }),
        ],
      },
    });
    expect(screen.getByRole('heading', { name: s.testGiven })).toBeTruthy();
    expect(screen.getByText('20 savol · bugun 20:00 gacha')).toBeTruthy();
    expect(screen.getByText(s.testNotStarted)).toBeTruthy();
    expect(screen.getByText('20 savol')).toBeTruthy();
    expect(screen.getByText(s.testDone)).toBeTruthy();
  });

  it('ochiq test yoʻq yoki server hali eski — karta chiqmaydi', () => {
    view({ home: HOME });
    expect(screen.queryByText(s.testGiven)).toBeNull();
  });
});

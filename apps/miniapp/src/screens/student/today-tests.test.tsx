import type { MyOnlineTestItem } from '@lg/contracts';
import { TelegramProvider } from '@lg/ui-tg';
import { createFakeWebApp } from '@lg/ui-tg/testing';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { lastResult, openTests, timeLeft } from '../../data/student-today-tests.js';
import { LastResultSection, OpenTestsSection } from './today-tests.js';

afterEach(cleanup);

const wrap = (ui: ReactNode) =>
  render(<TelegramProvider webApp={createFakeWebApp()}>{ui}</TelegramProvider>);

const NOW = Date.parse('2026-12-17T10:00:00Z');
const item = (over: Partial<MyOnlineTestItem>): MyOnlineTestItem => ({
  testId: 't1',
  title: 'Matematika #3',
  date: '2026-12-17',
  state: 'open',
  opensAt: '2026-12-17T08:00:00Z',
  closesAt: '2026-12-17T12:30:00Z',
  timeLimitMin: 40,
  questionCount: 30,
  attempt: null,
  ...over,
});
const score = {
  rawMilli: '24000',
  maxMilli: '30000',
  percent: 80,
  scaled: null,
  grade: null,
  correct: 24,
  wrong: 4,
  blank: 2,
};
const ITEMS = [
  item({}),
  item({
    testId: 't2',
    title: 'Fizika',
    attempt: { status: 'started', deadlineAt: '2026-12-17T10:25:00Z', score: null },
  }),
  item({ testId: 't3', state: 'scheduled' }),
  item({
    testId: 't4',
    title: 'Ingliz tili',
    date: '2026-12-15',
    state: 'closed',
    attempt: { status: 'submitted', deadlineAt: null, score },
  }),
  item({
    testId: 't5',
    title: 'Eski',
    date: '2026-12-01',
    state: 'closed',
    attempt: { status: 'submitted', deadlineAt: null, score: { ...score, percent: 50 } },
  }),
];

describe('T-263: oʻquvchi «Bugun» — ochiq testlar va oxirgi natija', () => {
  it('ochiq: boshlanmagan va davom etayotgan; rejalashtirilgan/yopilgan yoʻq', () => {
    expect(openTests(ITEMS).map((i) => i.testId)).toEqual(['t1', 't2']);
  });

  it('oxirgi natija — sana boʻyicha eng yangisi', () => {
    expect(lastResult(ITEMS)?.testId).toBe('t4');
    expect(lastResult([item({})])).toBeNull();
  });

  it('qolgan vaqt: soat+daqiqa, oʻtgan yoki muddatsiz — null', () => {
    expect(timeLeft('2026-12-17T12:30:00Z', NOW)).toEqual({ d: 0, h: 2, m: 30 });
    expect(timeLeft('2026-12-17T09:00:00Z', NOW)).toBeNull();
    expect(timeLeft(null, NOW)).toBeNull();
  });

  it('roʻyxat: qolgan vaqt va «Boshlash»/«Davom etish», bosilsa — ochiladi', () => {
    const onOpen = vi.fn();
    wrap(<OpenTestsSection items={openTests(ITEMS)} nowMs={NOW} onOpen={onOpen} />);
    expect(screen.getByText('Ochiq testlar')).toBeDefined();
    expect(screen.getByText(/2 soat 30 daqiqa qoldi/)).toBeDefined();
    // Boshlangan urinishda — urinish muddati (25 daqiqa), test yopilishi emas.
    expect(screen.getByText(/25 daqiqa qoldi/)).toBeDefined();
    expect(screen.getByText('Boshlash')).toBeDefined();
    fireEvent.click(screen.getByText('Davom etish'));
    expect(onOpen).toHaveBeenCalledWith(expect.objectContaining({ testId: 't2' }));
  });

  it('ochiq test yoʻq — boʻlim chiqmaydi', () => {
    const { container } = wrap(<OpenTestsSection items={[]} nowMs={NOW} onOpen={vi.fn()} />);
    expect(container.textContent).toBe('');
  });

  it('oxirgi natija kartasi: foiz va toʻgʻri javoblar', () => {
    const onAll = vi.fn();
    wrap(<LastResultSection item={ITEMS[3]!} onOpen={vi.fn()} onAll={onAll} />);
    expect(screen.getByText('Oxirgi natija')).toBeDefined();
    expect(screen.getByText('80%')).toBeDefined();
    expect(screen.getByText('30 savoldan 24 tasi toʻgʻri')).toBeDefined();
    fireEvent.click(screen.getByRole('button', { name: 'Testlar' }));
    expect(onAll).toHaveBeenCalledOnce();
  });
});

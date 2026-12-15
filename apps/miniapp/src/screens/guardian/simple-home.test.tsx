import { miniappMessages as t } from '@lg/i18n';
import { TelegramProvider } from '@lg/ui-tg';
import { createFakeWebApp } from '@lg/ui-tg/testing';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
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
  standing: { rank: 5, total: 20, attendance: 92, attendanceDelta: 4, tests: 72 },
};

const view = (over: Partial<Parameters<typeof SimpleHomeView>[0]> = {}) => {
  const fns = {
    onPay: vi.fn(),
    onChat: vi.fn(),
    onAbsence: vi.fn(),
    onSelect: vi.fn(),
    onCharts: vi.fn(),
  };
  render(
    <TelegramProvider webApp={createFakeWebApp()}>
      <SimpleHomeView items={CHILDREN} selected="c1" results={RESULTS} {...fns} {...over} />
    </TelegramProvider>,
  );
  return fns;
};

describe('42-band: ota-ona — bitta oddiy ekran', () => {
  it('oʻrni, davomat ↑, oxirgi 3 natija, ustoz izohi, qarz, «Ustozga yozish»', () => {
    const f = view();
    expect(screen.getByRole('heading', { name: 'Aliyeva Madina' })).toBeTruthy();
    expect(
      screen.getByText(s.rankValue.replace('{rank}', '5').replace('{total}', '20')),
    ).toBeTruthy();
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

import type { RevenueReportResponse } from '@lg/contracts';
import { miniappMessages as t, reportMessages as r } from '@lg/i18n';
import { TelegramProvider } from '@lg/ui-tg';
import { createFakeWebApp } from '@lg/ui-tg/testing';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { splitRows } from '../../data/revenue-split.js';
import { ALL_REVENUE, reportViews, withRevenueScope } from '../../data/staff-reports.js';
import { RevenueScopeBar } from './revenue-scope.js';
import { RevenueSplitCard } from './revenue-split.js';

afterEach(cleanup);
const item = (id: string, name: string, sum: string, own = false) => ({
  id,
  name,
  totalRevenue: sum,
  paymentCount: 1,
  studentCount: 1,
  ...(own ? { own } : {}),
});
const report = (...items: ReturnType<typeof item>[]): RevenueReportResponse => ({
  items,
  totalRevenue: '0',
  totalPayments: 0,
});
const month = report(
  item('t2', 'Aliyev', '900000'),
  item('t1', 'Sanjar', '600000', true),
  item('unset', '', '100000'),
  item('unassigned', '', '50000'),
);

describe('T-521: tushum kesimi', () => {
  it('BR-49: egasining oʻz guruhlari — birinchi va alohida jami; belgisizlar nomlanadi', () => {
    const view = reportViews.revenueView(month);
    expect(view.rows.map((x) => x.title)).toEqual([
      'Oʻzim (Sanjar)',
      'Aliyev',
      r.unset,
      r.unassigned,
    ]);
    expect(view.kpi.slice(2)).toEqual([
      { label: t.staffReports.ownGroups, value: 600_000n },
      { label: t.staffReports.otherTeachers, value: 900_000n },
    ]);
  });

  it('«Bugun» bloki: oy summasi, ostida bugungisi; kesim almashadi', () => {
    const onSplit = vi.fn();
    const rows = splitRows(month, report(item('t2', 'Aliyev', '300000')));
    expect(rows.map((x) => x.today)).toEqual([0n, 300_000n, 0n, 0n]);
    render(
      <TelegramProvider webApp={createFakeWebApp()}>
        <RevenueSplitCard split="teacher" rows={rows} onSplit={onSplit} onMore={vi.fn()} />
      </TelegramProvider>,
    );
    expect(screen.getByText(/300.000.soʻm bugun/)).toBeDefined();
    fireEvent.click(screen.getByRole('radio', { name: t.staffReports.by.subject }));
    expect(onSplit).toHaveBeenCalledWith('subject');
  });

  it('filtr: joy va «Bugun» birga; boʻshi soʻrovga qoʻshilmaydi', () => {
    const base = { from: '2026-12-01', to: '2026-12-31', groupBy: 'group' } as const;
    expect(withRevenueScope(base, ALL_REVENUE, '2026-12-18')).toEqual(base);
    const onChange = vi.fn();
    render(
      <RevenueScopeBar
        value={{ ...ALL_REVENUE, today: true }}
        places={['Chelak', 'Shahar']}
        subjects={[]}
        teachers={[{ id: 't1', name: 'Sanjar' }]}
        onChange={onChange}
      />,
    );
    fireEvent.change(screen.getByLabelText(t.staffReports.by.place), {
      target: { value: 'Chelak' },
    });
    const next = { ...ALL_REVENUE, today: true, place: 'Chelak' };
    expect(onChange).toHaveBeenCalledWith(next);
    expect(screen.queryByLabelText(t.staffReports.by.teacher)).toBeNull();
    expect(withRevenueScope(base, next, '2026-12-18')).toEqual({
      from: '2026-12-18',
      to: '2026-12-18',
      groupBy: 'group',
      place: 'Chelak',
    });
  });
});

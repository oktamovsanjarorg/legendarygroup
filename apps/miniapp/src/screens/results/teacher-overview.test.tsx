import { resultsMessages as r } from '@lg/i18n';
import { TelegramProvider } from '@lg/ui-tg';
import { createFakeWebApp } from '@lg/ui-tg/testing';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { PeriodProps } from './kit.js';
import { attentionMock, overviewMock } from './results-mock.js';
import { TeacherOverviewView } from './teacher-overview.js';

afterEach(cleanup);
const noop = () => undefined;
const period: PeriodProps = {
  period: '2026-12',
  current: '2026-12',
  span: 1,
  onStep: noop,
  onSpan: noop,
  day: '2026-12-10',
  today: '2026-12-10',
  onDay: noop,
};

const view = (o: { onGroup?: (id: string) => void; onAttention?: () => void } = {}) =>
  render(
    <TelegramProvider webApp={createFakeWebApp()}>
      <TeacherOverviewView
        data={overviewMock}
        attention={attentionMock}
        period={period}
        file={{ busy: false, onSend: noop }}
        onGroup={o.onGroup ?? noop}
        onAttention={o.onAttention ?? noop}
      />
    </TelegramProvider>,
  );

describe('T-219 ustoz «Natijalar»: oʻz guruhlari va 3 raqam', () => {
  it('kesim tanlovi yoʻq; har guruhda davomat, vazifa, test va eʼtibor soni', () => {
    view();
    expect(screen.getByText(r.ui.teacherTitle)).toBeTruthy();
    expect(screen.queryByRole('radiogroup', { name: r.ui.byLabel })).toBeNull();
    expect(screen.queryByRole('radio', { name: r.by.teacher })).toBeNull();
    const row = screen.getByRole('button', { name: /Ingliz tili B1/ });
    const w = within(row);
    expect(w.getByText('88,5%')).toBeTruthy();
    expect(w.getByText('82%')).toBeTruthy();
    expect(w.getByText('76%')).toBeTruthy();
    expect(w.getByText(r.ui.teacherAttention.replace('{n}', '1'))).toBeTruthy();
    // Testsiz guruh — «—».
    expect(
      within(screen.getByRole('button', { name: /Matematika 9/ })).getByText('—'),
    ).toBeTruthy();
  });

  it('guruh → jurnal, «Eʼtibor kerak» → roʻyxat', () => {
    const onGroup = vi.fn();
    const onAttention = vi.fn();
    view({ onGroup, onAttention });
    fireEvent.click(screen.getByRole('button', { name: /Ingliz tili B1/ }));
    expect(onGroup).toHaveBeenCalledWith(overviewMock.rows[0]!.id);
    fireEvent.click(screen.getByRole('button', { name: new RegExp(r.kpi.attention) }));
    expect(onAttention).toHaveBeenCalled();
  });
});

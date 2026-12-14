import { miniappMessages as t } from '@lg/i18n';
import { TelegramProvider } from '@lg/ui-tg';
import { createFakeWebApp } from '@lg/ui-tg/testing';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { weekDates } from '../../data/time.js';
import { CalendarView } from './calendar.js';
import { lessonDuration, weekTitle } from './calendar-week.js';
import { lesson } from './lists-mock.js';
import { cancelledLesson } from './org-mock.js';

afterEach(cleanup);
const wrap = (ui: ReactNode) =>
  render(<TelegramProvider webApp={createFakeWebApp()}>{ui}</TelegramProvider>);
const c = t.staffCalendar;
const noop = () => undefined;

describe('MS-22 Darslar kalendari — koʻrinish (T-151)', () => {
  it('hafta sarlavhasi: bir oy, ikki oy, ikki yil', () => {
    expect(weekTitle('2026-12-14', '2026-12-20')).toBe('dekabr, 2026');
    expect(weekTitle('2026-11-30', '2026-12-06')).toBe('noyabr – dekabr, 2026');
    expect(weekTitle('2026-12-28', '2027-01-03')).toBe('dekabr, 2026 – yanvar, 2027');
  });

  it('davomiylik', () => {
    expect(lessonDuration('14:00', '18:30')).toBe('4 soat 30 daq');
    expect(lessonDuration('15:00', '16:00')).toBe('1 soat');
    expect(lessonDuration('15:00', '15:45')).toBe('45 daq');
    expect(lessonDuration('15:00', '15:00')).toBe('');
  });

  const view = (selected: string, today: string, onSelect = vi.fn()) => {
    wrap(
      <CalendarView
        title="noyabr, 2026"
        week={weekDates(selected).map((d) => ({ date: d, day: Number(d.slice(8)) }))}
        selected={selected}
        today={today}
        lessons={selected === lesson.date ? [lesson, cancelledLesson] : []}
        onSelect={onSelect}
        onWeek={noop}
        onOpen={noop}
        onExtra={noop}
      />,
    );
    return onSelect;
  };

  it('bugun belgilangan; boshqa kun tanlansa «Bugun» tugmasi qaytaradi', () => {
    const onSelect = view(lesson.date, '2026-11-24');
    expect(screen.getByRole('button', { current: 'date' }).textContent).toContain('24');
    expect(screen.getByText(c.count.replace('{n}', '2'))).toBeTruthy();
    expect(screen.getAllByText('1 soat 20 daq')).toHaveLength(2);
    fireEvent.click(screen.getByRole('button', { name: c.today }));
    expect(onSelect).toHaveBeenCalledWith('2026-11-24');
  });

  it('bugungi kunda «Bugun» tugmasi yoʻq; boʻsh kun — maslahat', () => {
    view('2026-11-24', '2026-11-24');
    expect(screen.queryByRole('button', { name: c.today })).toBeNull();
    expect(screen.getByText(c.empty)).toBeTruthy();
    expect(screen.getByText(c.emptyHint)).toBeTruthy();
  });
});

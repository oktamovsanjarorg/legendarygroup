import type { LessonDto } from '@lg/contracts';
import { miniappMessages as t } from '@lg/i18n';
import { TelegramProvider } from '@lg/ui-tg';
import { createFakeWebApp } from '@lg/ui-tg/testing';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { lessonNow, lessonOver } from '../../data/staff-calendar.js';
import { weekDates } from '../../data/time.js';
import { CalendarView, type CalendarViewProps } from './calendar.js';
import { dayText, dayTitle, weekRange } from './calendar-week.js';
import { lesson } from './lists-mock.js';
import { cancelledLesson } from './org-mock.js';

afterEach(cleanup);
const c = t.staffCalendar;
const noop = () => undefined;

describe('MS-22 Dars jadvali — koʻrinish (T-151, T-569)', () => {
  it('hafta oraligʻi: bir oy, ikki oy; iyun va iyul adashmaydi', () => {
    expect(weekRange('2026-12-21', '2026-12-27')).toBe('21–27-dek');
    expect(weekRange('2026-12-28', '2027-01-03')).toBe('28-dek – 3-yan');
    expect(weekRange('2026-06-29', '2026-07-05')).toBe('29-iyun – 5-iyul');
  });

  it('kun sarlavhasi va darslar soni', () => {
    expect(dayTitle('2026-12-26', '2026-12-26', 3)).toBe('Bugun, 26-dekabr · 3\u00A0ta\u00A0dars');
    expect(dayTitle('2026-12-27', '2026-12-26', 0)).toBe('Yakshanba, 27-dekabr');
    expect(dayText('2026-12-26', '2026-12-26')).toBe('Bugun');
  });

  it('hozir ketayotgan va tugagan dars', () => {
    const at = (hhmm: string) => new Date(`${lesson.date}T${hhmm}:00+05:00`);
    expect([at('14:59'), at('15:00'), at('16:20')].map((x) => lessonNow(lesson, x))).toEqual([
      false,
      true,
      false,
    ]);
    expect(lessonNow({ ...lesson, status: 'cancelled' }, at('15:30'))).toBe(false);
    expect([at('16:19'), at('16:20')].map((x) => lessonOver(lesson, x))).toEqual([false, true]);
  });

  const view = (selected: string, today: string, o: Partial<CalendarViewProps> = {}) =>
    render(
      <TelegramProvider webApp={createFakeWebApp()}>
        <CalendarView
          range="23–29-noy"
          week={weekDates(selected).map((d) => ({ date: d, day: Number(d.slice(8)) }))}
          selected={selected}
          today={today}
          lessons={selected === lesson.date ? [lesson, cancelledLesson] : []}
          tones={new Map([[lesson.group.id, 'teal']])}
          now={(l: LessonDto) => l.id === lesson.id}
          onSelect={noop}
          onWeek={noop}
          onOpen={noop}
          onExtra={noop}
          {...o}
        />
      </TelegramProvider>,
    );

  it('bugun belgilangan; boshqa kun tanlansa «Bugun» tugmasi qaytaradi', () => {
    const onSelect = vi.fn();
    view(lesson.date, '2026-11-24', { onSelect });
    expect(screen.getByRole('button', { current: 'date' }).textContent).toContain('24');
    fireEvent.click(screen.getByRole('button', { name: c.today }));
    expect(onSelect).toHaveBeenCalledWith('2026-11-24');
  });

  it('qatorda «Hozir», bekor qilingani yozuv bilan ham; bosilsa — shu dars', () => {
    const onOpen = vi.fn();
    view(lesson.date, lesson.date, { onOpen });
    expect(screen.getByText('Bugun, 26-noyabr · 2 ta dars')).toBeTruthy();
    const [first, second] = screen.getAllByRole('listitem');
    expect(within(first!).getByText(c.now)).toBeTruthy();
    expect(first!.textContent).toContain('Karimov Anvar · 2-xona');
    expect(within(second!).getByText(t.staffAttendance.cancelled)).toBeTruthy();
    fireEvent.click(within(first!).getByRole('button'));
    expect(onOpen).toHaveBeenCalledWith(lesson);
  });

  it('bugungi kunda «Bugun» tugmasi yoʻq; boʻsh kunda ham dars qoʻshish mumkin', () => {
    const onExtra = vi.fn();
    view('2026-11-24', '2026-11-24', { onExtra });
    expect(screen.queryByRole('button', { name: c.today })).toBeNull();
    expect(screen.getByText(c.empty)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: c.addExtra }));
    expect(onExtra).toHaveBeenCalledOnce();
  });
});

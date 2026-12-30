import { miniappMessages as t } from '@lg/i18n';
import { TelegramProvider } from '@lg/ui-tg';
import { createFakeWebApp, type FakeWebApp } from '@lg/ui-tg/testing';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { markState, perLesson, perStudent } from '../../data/staff-attendance.js';
import { lessonActions, whenReady } from '../../data/staff-calendar.js';
import { atTashkent } from '../../data/time.js';
import { courseForm, courseReady, parseLevels } from '../../data/staff-catalog.js';
import { HolidaysView } from './holidays.js';
import { lesson } from './lists-mock.js';
import { type CancelAudience, LessonCancelView } from './lesson-cancel.js';
import { type LessonActionsProps, LessonView } from './lesson-card.js';
import { LessonReplaceView } from './lesson-forms.js';
import { cancelledLesson, course, day } from './org-mock.js';

afterEach(cleanup);
const wrap = (ui: ReactNode): FakeWebApp => {
  const wa = createFakeWebApp();
  render(<TelegramProvider webApp={wa}>{ui}</TelegramProvider>);
  return wa;
};
const button = (name: string | RegExp) => screen.getByRole('button', { name });
const noop = () => undefined;
const c = t.staffCalendar;

describe('MS-22 Darslar kalendari (T-151, BR-5)', () => {
  it('amallar holatga qarab: yopilgan oy darsi bekor/qoplanmaydi, oʻtgan dars koʻchmaydi', () => {
    const can = (l: typeof lesson, today: string) =>
      lessonActions(l, today, new Date(`${today}T23:00:00+05:00`));
    expect(can(lesson, '2026-11-24')).toMatchObject({ cancel: true, move: true, makeup: false });
    expect(can(lesson, '2026-12-01')).toMatchObject({ cancel: false, move: false });
    expect(can({ ...lesson, status: 'done' }, '2026-11-26')).toMatchObject({
      cancel: true,
      move: false,
      attendance: true,
    });
    expect(can(cancelledLesson, '2026-11-24')).toMatchObject({ restore: true, makeup: true });
    expect(can({ ...cancelledLesson, cancelSource: 'holiday' }, '2026-11-24').restore).toBe(false);
  });

  it('vaqt: oʻtmas, kamida 15 daqiqa', () => {
    const w = { date: '2026-11-25', startTime: '10:00', endTime: '11:00' };
    expect(whenReady(w, '2026-11-24')).toBe(true);
    expect(whenReady({ ...w, endTime: '10:10' }, '2026-11-24')).toBe(false);
    expect(whenReady({ ...w, date: '2026-11-23' }, '2026-11-24')).toBe(false);
  });

  it('dars sahifasi: amallar holatga qarab; qaytarish tasdiq bilan', () => {
    const onRestore = vi.fn();
    const props = (l: typeof lesson): LessonActionsProps => ({
      lesson: l,
      can: lessonActions(l, '2026-11-24', new Date('2026-11-24T23:00:00+05:00')),
      tells: true,
      busy: false,
      onAttendance: noop,
      onGrades: noop,
      onGroup: noop,
      onCancel: noop,
      onMove: noop,
      onMakeup: noop,
      onReplace: noop,
      onRestore,
    });
    wrap(<LessonView {...props(lesson)} />);
    // Kelajak darsda davomat va baho yoʻq; koʻchirish, oʻrniga ustoz va bekor qilish bor.
    expect(screen.queryByRole('button', { name: c.attendance })).toBeNull();
    expect(screen.queryByRole('button', { name: new RegExp(t.grades.open) })).toBeNull();
    for (const x of [c.move, c.substituteSet, c.cancel, c.group])
      expect(button(new RegExp(x))).toBeTruthy();
    expect(screen.getByText(c.cancelRowHint)).toBeTruthy();
    cleanup();
    const wa = wrap(<LessonView {...props(cancelledLesson)} />);
    expect(screen.queryByRole('button', { name: new RegExp(c.cancel) })).toBeNull();
    // Sababi va puli nima boʻlishi — qatorlarda; asosiy ish — oʻrniga dars.
    expect(screen.getByText(c.undecided)).toBeTruthy();
    expect(wa.MainButton.params.text).toBe(c.makeup);
    fireEvent.click(button(new RegExp(c.restore)));
    fireEvent.click(screen.getAllByRole('button', { name: c.restore }).at(-1)!);
    expect(onRestore).toHaveBeenCalledOnce();
  });

  it('baho — dars boshlanganda chiqadi (boshlanishigacha yoʻq)', () => {
    const start = atTashkent(lesson.date, lesson.startTime);
    const grades = (now: Date) => lessonActions(lesson, lesson.date, now).grades;
    expect(grades(new Date(start.getTime() - 1))).toBe(false);
    expect(grades(start)).toBe(true);
  });

  const cancelView = (audience: CancelAudience, onSave = vi.fn(), unsent = false) => {
    const onResend = vi.fn();
    const wa = wrap(
      <LessonCancelView {...{ lesson, audience, onSave, onResend, unsent }} saving={false} />,
    );
    const reason = () =>
      fireEvent.change(screen.getByLabelText(c.reasonLabel), { target: { value: 'Ustoz kasal' } });
    return { wa, onSave, onResend, reason };
  };

  it('BR-5 bekor qilish: sabab shart, kredit tanlanadi; kimga va qanday xabar borishi koʻrinadi', () => {
    const { wa, onSave, reason } = cancelView({ count: 14, failed: false });
    expect(wa.MainButton.params.is_active).toBe(false);
    expect(screen.getByText('14 kishiga, botda')).toBeTruthy();
    expect(
      screen.getByText(/«IELTS A1: payshanba, 26-noyabr, soat 15:00–16:20 dagi dars boʻlmaydi\.»/),
    ).toBeTruthy();
    reason();
    fireEvent.click(screen.getByRole('radio', { name: new RegExp(c.takeMoney) }));
    act(() => wa.MainButton.click());
    expect(onSave).toHaveBeenCalledWith({
      reason: 'Ustoz kasal',
      compensation: 'credit',
      notify: true,
    });
    fireEvent.click(button(c.notify.none));
    expect(screen.queryByText(/dagi dars boʻlmaydi/)).toBeNull();
    act(() => wa.MainButton.click());
    expect(onSave).toHaveBeenLastCalledWith(expect.objectContaining({ notify: false }));
  });

  it('xabar yuborib boʻlmasa — sababi yoziladi, dars xabarsiz bekor boʻladi', () => {
    const { wa, onSave, reason } = cancelView({ off: c.notify.past });
    expect(screen.getByText(c.notify.past)).toBeTruthy();
    expect(screen.queryByRole('button', { name: new RegExp(c.notify.everyone) })).toBeNull();
    reason();
    act(() => wa.MainButton.click());
    expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ notify: false }));
  });

  it('dars bekor boʻldi, xabar ketmadi — faqat xabar qayta yuboriladi', () => {
    const { wa, onSave, onResend } = cancelView({ count: 14, failed: false }, vi.fn(), true);
    expect(screen.getByText(c.notify.unsent)).toBeTruthy();
    expect(wa.MainButton.params.text).toBe(c.notify.resend);
    act(() => wa.MainButton.click());
    expect(onResend).toHaveBeenCalledOnce();
    expect(onSave).not.toHaveBeenCalled();
  });

  it('oʻrinbosar: faqat oʻzgargani yuboriladi', () => {
    const onSave = vi.fn();
    const wa = wrap(
      <LessonReplaceView
        subtitle="IELTS A1 · payshanba, 26-noyabr, 15:00"
        ownTeacherId="t1"
        teachers={[{ id: 't2', name: 'Sodiqova Lola' }]}
        rooms={[]}
        teacherId={null}
        roomId={null}
        saving={false}
        onSave={onSave}
      />,
    );
    expect(wa.MainButton.params.is_active).toBe(false);
    fireEvent.click(screen.getByRole('radio', { name: /Sodiqova Lola/ }));
    expect(wa.MainButton.params.text).toBe(c.willTeach.replace('{name}', 'Sodiqova Lola'));
    act(() => wa.MainButton.click());
    expect(onSave).toHaveBeenCalledWith({ teacherId: 't2' });
  });

  it('bayram: oʻtgani olib tashlanmaydi', () => {
    const onDelete = vi.fn();
    wrap(
      <HolidaysView
        year={2026}
        today="2026-11-24"
        items={[
          { date: '2026-09-01', name: 'Mustaqillik' },
          { date: '2026-12-08', name: 'Konstitutsiya' },
        ]}
        saving={false}
        onYear={noop}
        onAdd={noop}
        onDelete={onDelete}
      />,
    );
    expect(screen.queryByRole('button', { name: /Mustaqillik/ })).toBeNull();
    fireEvent.click(button(/Konstitutsiya/));
    fireEvent.click(button(c.deleteHoliday));
    expect(onDelete).toHaveBeenCalledWith('2026-12-08');
  });
});

describe('MS-13 Davomat nazorati (T-137, BR-30)', () => {
  const [marked, unmarked] = day.lessons as [(typeof day.lessons)[0], (typeof day.lessons)[0]];
  const start = new Date('2026-11-24T06:00:00Z');

  it('dars holati', () => {
    const after = new Date('2026-11-24T07:00:00Z');
    expect(markState(marked, start, after)).toBe('marked');
    expect(markState(unmarked, start, after)).toBe('unmarked');
    expect(markState(unmarked, after, start)).toBe('notStarted');
    expect(markState({ ...unmarked, expected: 0 }, start, after)).toBe('noStudents');
    expect(markState({ ...marked, cancelled: true }, start, after)).toBe('cancelled');
  });

  it('oy jadvali: bekor dars hisobga olinmaydi, kech qolgan — kelgan', () => {
    const g = {
      groupId: 'g1',
      lessons: [
        { id: 'l1', date: '2026-11-02', startTime: '10:00', cancelled: false },
        { id: 'l2', date: '2026-11-04', startTime: '10:00', cancelled: true },
      ],
      students: [{ id: 's1', name: 'A' }],
      marks: [
        { lessonId: 'l1', studentId: 's1', status: 'late' as const },
        { lessonId: 'l2', studentId: 's1', status: 'absent' as const },
      ],
    };
    expect(perStudent(g)).toEqual([{ id: 's1', name: 'A', came: 1, total: 1 }]);
    expect(perLesson(g)[0]).toMatchObject({ came: 1, total: 1 });
  });
});

describe('MS-21 Kurslar (T-150)', () => {
  it('darajalar takrorsiz; davomiylik chegarasi', () => {
    expect(parseLevels('A1, a1, , B2')).toEqual(['A1', 'B2']);
    const f = courseForm(course);
    expect(courseReady(f)).toBe(true);
    expect(courseReady({ ...f, duration: '5' })).toBe(false);
    expect(courseReady({ ...f, price: null })).toBe(false);
  });
});

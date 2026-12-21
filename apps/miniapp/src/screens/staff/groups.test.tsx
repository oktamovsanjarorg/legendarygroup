import { miniappMessages as t } from '@lg/i18n';
import { ApiError } from '@lg/ui-core';
import { TelegramProvider } from '@lg/ui-tg';
import { createFakeWebApp, type FakeWebApp } from '@lg/ui-tg/testing';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  conflictText,
  emptyGroup,
  groupForm,
  groupReady,
  knownLabels,
  matches,
  scheduleText,
  updateGroupBody,
} from '../../data/staff-groups.js';
import { GroupScheduleView, GroupTeacherView } from './group-forms.js';
import { GroupsView, GroupView } from './groups.js';
import { group, groupItem, roster } from './org-mock.js';

afterEach(cleanup);
const wrap = (ui: ReactNode): FakeWebApp => {
  const wa = createFakeWebApp();
  render(<TelegramProvider webApp={wa}>{ui}</TelegramProvider>);
  return wa;
};
const button = (name: string | RegExp) => screen.getByRole('button', { name });
const noop = () => undefined;
const c = t.staffGroups;

describe('MS-12/MS-20 Guruhlar (T-136, T-149)', () => {
  it('jadval matni: bir vaqtdagi kunlar birga; qidiruv apostrofga qaramaydi', () => {
    expect(scheduleText(group.slots)).toBe('Du, Ch, Ju 15:00–16:30');
    expect(matches({ ...groupItem, name: 'Oʻquv' }, "o'quv")).toBe(true);
    expect(matches(groupItem, 'karim')).toBe(true);
    expect(matches(groupItem, 'zzz')).toBe(false);
  });

  it('forma: kurs, narx, sigʻim shart; tahrirda faqat oʻzgargani yuboriladi', () => {
    expect(groupReady(emptyGroup('2026-11-24'))).toBe(false);
    const f = groupForm(group);
    expect(groupReady(f)).toBe(true);
    expect(groupReady({ ...f, maxStudents: '0' })).toBe(false);
    expect(groupReady({ ...f, endDate: '2026-08-01' })).toBe(false);
    expect(updateGroupBody(f, group)).toBeNull();
    expect(updateGroupBody({ ...f, price: 700_000n }, group)).toEqual({ monthlyPrice: '700000' });
  });

  it('ADR 0015: joy va fan — oʻzgargani yuboriladi, boʻshatilsa null; bir harf tayyor emas', () => {
    const f = groupForm({ ...group, place: 'Chelak', subject: 'Kimyo' });
    const g = { ...group, place: 'Chelak', subject: 'Kimyo' };
    expect(updateGroupBody({ ...f, place: 'Shahar' }, g)).toEqual({ place: 'Shahar' });
    expect(updateGroupBody({ ...f, subject: ' ' }, g)).toEqual({ subject: null });
    expect(groupReady({ ...f, place: 'C' })).toBe(false);
    expect(knownLabels([groupItem, g, { ...g, place: 'Anhor' }], 'place')).toEqual([
      'Anhor',
      'Chelak',
    ]);
  });

  it('jadval toʻqnashuvi — qaysi guruh bilan', () => {
    const e = new ApiError(409, 'SCHEDULE_CONFLICT', '', 'r1', {
      conflicts: [
        {
          kind: 'room',
          resourceId: 'r1',
          groupId: 'g2',
          groupName: 'Matematika 7',
          weekday: 3,
          startTime: '15:00',
          endTime: '16:30',
        },
      ],
    });
    expect(conflictText(e)).toBe('Xona band: Matematika 7 — Ch 15:00–16:30');
    expect(conflictText(new Error('x'))).toBeNull();
  });

  it('roʻyxat: toʻlganlik; yangi guruh — faqat ruxsat bilan', () => {
    const view = (canManage: boolean) => (
      <GroupsView
        items={[groupItem]}
        counts={{ g1: 9 }}
        filter="current"
        query=""
        canManage={canManage}
        onFilter={noop}
        onQuery={noop}
        onOpen={noop}
        onAdd={noop}
      />
    );
    expect(wrap(view(false)).MainButton.params.is_visible).toBe(false);
    expect(screen.getByText('9/12')).toBeTruthy();
    cleanup();
    expect(wrap(view(true)).MainButton.params.is_visible).toBe(true);
  });

  const groupView = (over: object) => (
    <GroupView
      group={group}
      today="2026-11-24"
      roster={roster}
      lessons={[]}
      canManage
      canEditPast
      busy={false}
      onEdit={noop}
      onSchedule={noop}
      onTeacher={noop}
      onGrading={noop}
      onEndTeacher={noop}
      onStatus={noop}
      onStudent={noop}
      onLesson={noop}
      onAttendance={noop}
      {...over}
    />
  );

  it('T-230: roster qatorida telefon va teglar (qarz, kelmagan, bot)', () => {
    const hit = {
      id: 's1',
      code: 'LG-1001',
      name: 'Aliyev Jasur',
      phone: '+998901112233',
      groups: [],
      debt: 300_000n,
      month: { absent: 2, late: 0 },
      telegram: false,
    };
    wrap(groupView({ tags: new Map([['s1', hit]]) }));
    expect(screen.getByText('+998901112233')).toBeTruthy();
    expect(screen.getByText('Bu oy 2 ta kelmadi')).toBeTruthy();
    expect(screen.getByText(t.studentTags.noBot)).toBeTruthy();
    // teglar kelmagan oʻquvchi — holat matni avvalgidek
    expect(screen.getByText(c.states.frozen)).toBeTruthy();
  });

  it('T-524: roster — A–Z; «Qarzdor» va «Koʻp qoldirgan» boʻlimlari soni bilan', () => {
    const base = { code: 'LG-1', phone: '', groups: [], debt: 0n };
    const tags = new Map([
      ['s1', { ...base, id: 's1', name: 'Aliyev Jasur', debt: 300_000n, month: null }],
      ['s2', { ...base, id: 's2', name: 'Rahimova Malika', month: { absent: 3, late: 0 } }],
    ]);
    const extra = {
      enrollmentId: 'e0',
      studentId: 's0',
      code: 1000,
      fullName: 'Zokirov Bek',
      state: 'active' as const,
    };
    wrap(groupView({ roster: [extra, ...roster], tags }));
    const names = () =>
      ['Aliyev Jasur', 'Rahimova Malika', 'Zokirov Bek'].filter((n) => screen.queryByText(n));
    expect(names()).toEqual(['Aliyev Jasur', 'Rahimova Malika', 'Zokirov Bek']);
    const order = screen.getAllByText(/Aliyev Jasur|Zokirov Bek/).map((e) => e.textContent);
    expect(order).toEqual(['Aliyev Jasur', 'Zokirov Bek']);
    expect(screen.getByRole('radio', { name: `${c.roster.all} 3` })).toBeTruthy();
    fireEvent.click(screen.getByRole('radio', { name: `${c.roster.debt} 1` }));
    expect(names()).toEqual(['Aliyev Jasur']);
    fireEvent.click(screen.getByRole('radio', { name: `${c.roster.absent} 1` }));
    expect(names()).toEqual(['Rahimova Malika']);
  });

  it('T-524: roster teglari yuklanmagan — boʻlimlar yoʻq', () => {
    wrap(groupView({}));
    expect(screen.queryByRole('radio', { name: new RegExp(c.roster.debt) })).toBeNull();
  });

  it('T-524: guruhlar tablarida son (qidiruv bilan)', () => {
    wrap(
      <GroupsView
        items={[groupItem]}
        counts={{}}
        tabCounts={{ current: 4, finished: 2 }}
        filter="current"
        query=""
        canManage={false}
        onFilter={noop}
        onQuery={noop}
        onOpen={noop}
        onAdd={noop}
      />,
    );
    expect(screen.getByRole('radio', { name: `${c.filters.current} 4` })).toBeTruthy();
    expect(screen.getByRole('radio', { name: `${c.filters.finished} 2` })).toBeTruthy();
  });

  it('yakunlash — oqibati bilan tasdiqlanadi (Q-102)', () => {
    const onStatus = vi.fn();
    wrap(groupView({ onStatus }));
    fireEvent.click(button(c.to.finished));
    expect(onStatus).not.toHaveBeenCalled();
    expect(screen.getByText(c.ask.finished)).toBeTruthy();
    fireEvent.click(screen.getAllByRole('button', { name: c.to.finished }).at(-1)!);
    expect(onStatus).toHaveBeenCalledWith('finished');
  });

  it('yordamchi ustoz chiqariladi; ruxsatsiz amallar yoʻq', () => {
    const onEndTeacher = vi.fn();
    wrap(groupView({ onEndTeacher }));
    fireEvent.click(button(/Sodiqova Lola/));
    fireEvent.click(button(c.endAssistant));
    expect(onEndTeacher).toHaveBeenCalledWith('a2');
    cleanup();
    wrap(groupView({ canManage: false }));
    expect(screen.queryByText(c.statusActions)).toBeNull();
    expect(screen.queryByRole('button', { name: c.grading })).toBeNull();
    expect(screen.queryByRole('button', { name: c.edit })).toBeNull();
  });

  it('T-186: asosiy amallar tepada — davomat, baholash, jadval, ustoz, tahrirlash', () => {
    const on = {
      onAttendance: vi.fn(),
      onGrading: vi.fn(),
      onSchedule: vi.fn(),
      onTeacher: vi.fn(),
      onEdit: vi.fn(),
    };
    wrap(groupView(on));
    const tiles = [c.monthAttendance, c.grading, c.changeSchedule, c.addTeacher, c.edit];
    for (const name of tiles) fireEvent.click(button(name));
    for (const fn of Object.values(on)) expect(fn).toHaveBeenCalledOnce();
    // Amallar oʻquvchilar roʻyxatidan oldin (pastga surish shart emas).
    const html = document.body.innerHTML;
    expect(html.indexOf(c.grading)).toBeLessThan(html.indexOf(c.students));
  });

  it('MS-25: testlar havolasi faqat ruxsat (onTests) boʻlsa', () => {
    const onTests = vi.fn();
    wrap(groupView({ onTests }));
    fireEvent.click(button(c.tests));
    expect(onTests).toHaveBeenCalled();
    cleanup();
    wrap(groupView({}));
    expect(screen.queryByText(c.tests)).toBeNull();
  });

  it('jadval: kun + vaqt qoʻshiladi, tugash kurs davomiyligidan', () => {
    const onSave = vi.fn();
    const wa = wrap(
      <GroupScheduleView
        initial={[]}
        from="2026-11-24"
        durationMin={90}
        saving={false}
        onSave={onSave}
      />,
    );
    fireEvent.click(button('Du'));
    fireEvent.click(button('Ch'));
    fireEvent.change(screen.getByLabelText(c.start), { target: { value: '15:00' } });
    fireEvent.click(button(c.addSlot));
    act(() => wa.MainButton.click());
    expect(onSave).toHaveBeenCalledWith('2026-11-24', [
      { weekday: 1, startTime: '15:00', endTime: '16:30' },
      { weekday: 3, startTime: '15:00', endTime: '16:30' },
    ]);
  });

  it('ustoz biriktirish: ustoz tanlanmasa yopiq', () => {
    const onSave = vi.fn();
    const wa = wrap(
      <GroupTeacherView
        teachers={[{ id: 't1', name: 'Karimov Anvar' }]}
        from="2026-11-24"
        saving={false}
        onSave={onSave}
      />,
    );
    expect(wa.MainButton.params.is_active).toBe(false);
    fireEvent.click(button('Karimov Anvar'));
    act(() => wa.MainButton.click());
    expect(onSave).toHaveBeenCalledWith({ teacherId: 't1', role: 'main', from: '2026-11-24' });
  });
});

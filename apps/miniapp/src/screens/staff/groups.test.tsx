import { miniappMessages as t } from '@lg/i18n';
import { ApiError } from '@lg/ui-core';
import { TelegramProvider } from '@lg/ui-tg';
import { createFakeWebApp, type FakeWebApp } from '@lg/ui-tg/testing';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { Star } from 'lucide-react';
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
import type { HomeLesson } from '../../data/home-lessons.js';
import { GroupScheduleView } from './group-forms.js';
import { GroupTeacherView } from './group-teacher.js';
import { GroupView, type GroupViewProps } from './group-view.js';
import { GroupsView } from './groups.js';
import { group, groupItem, roster } from './org-mock.js';
import type { StudentHit } from './search.js';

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
        tones={new Map()}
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
    wrap(view(false));
    expect(screen.getByText('9/12')).toBeTruthy();
    expect(screen.queryByRole('button', { name: c.add })).toBeNull();
    cleanup();
    wrap(view(true));
    expect(button(c.add).textContent).toBe(c.addShort);
  });

  const groupView = (over: Partial<GroupViewProps>) => (
    <GroupView
      group={group}
      today="2026-11-24"
      tab="students"
      onTab={noop}
      now={undefined}
      onNow={noop}
      numbers={undefined}
      month="Noyabr"
      roster={roster}
      lessons={[]}
      tests={null}
      canManage
      busy={false}
      onEdit={noop}
      onSchedule={noop}
      onTeacher={noop}
      onGrading={noop}
      onStatus={noop}
      onStudent={noop}
      onLesson={noop}
      onJournal={noop}
      {...over}
    />
  );
  const hitOf = (over: Partial<StudentHit>): StudentHit => ({
    id: 's1',
    code: 'LG-1001',
    name: 'Aliyev Jasur',
    phone: '+998901112233',
    groups: [],
    debt: 0n,
    ...over,
  });
  const rowText = () => button(/Aliyev Jasur/).textContent;

  it('T-570: qatorda eng muhim gap; oʻngda qarz boʻlsa — bittasi', () => {
    const show = (over: Partial<StudentHit>) => {
      cleanup();
      wrap(groupView({ tags: new Map([['s1', hitOf(over)]]) }));
      return rowText();
    };
    const month = { absent: 2, late: 1 };
    expect(show({ month })).toContain('2 ta kelmadi · 1 marta kechikdi');
    expect(show({ month, debt: 300_000n })).toMatch(/2 ta kelmadiQarzi 300\s000$/);
    expect(show({ month: { absent: 4, late: 0 }, telegram: false })).toContain(
      '4 ta kelmadi · Botda yoʻq',
    );
    expect(show({ month, telegram: false })).toContain('Botda yoʻq · 2 ta kelmadi');
    // Ota-onasi botda boʻlsa, xabar boradi.
    expect(show({ telegram: false, guardianTelegram: true })).toContain(c.row.fine);
    // Teglari kelmagan oʻquvchi — holat matni avvalgidek.
    expect(button(/Rahimova Malika/).textContent).toContain(c.states.frozen);
  });

  it('T-570: teglar kelmagan — «Hammasi joyida» deyilmaydi', () => {
    wrap(groupView({}));
    expect(screen.queryByText(c.row.fine)).toBeNull();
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
        tones={new Map()}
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
    wrap(groupView({ tab: 'setup', onStatus }));
    fireEvent.click(button(c.to.finished));
    expect(onStatus).not.toHaveBeenCalled();
    expect(screen.getByText(c.ask.finished)).toBeTruthy();
    fireEvent.click(screen.getAllByRole('button', { name: c.to.finished }).at(-1)!);
    expect(onStatus).toHaveBeenCalledWith('finished');
  });

  it('ruxsatsiz oʻzgartirish qatorlari yoʻq, maʼlumot koʻrinadi', () => {
    wrap(groupView({ tab: 'setup', canManage: false }));
    expect(screen.queryByText(c.statusActions)).toBeNull();
    for (const name of [c.priceRoom, c.lessonDays, c.teacherRow, c.grading])
      expect(screen.queryByRole('button', { name: new RegExp(name) })).toBeNull();
    for (const label of [c.course, c.place, c.schedule, c.room, c.grading, c.price, c.dates])
      expect(screen.getByText(label)).toBeTruthy();
  });

  it('T-570: «Sozlash» — nomi, kunlari, ustozi, baholash; tugagan guruhda faqat baholash', () => {
    const on = { onGrading: vi.fn(), onSchedule: vi.fn(), onTeacher: vi.fn(), onEdit: vi.fn() };
    wrap(groupView({ tab: 'setup', ...on }));
    for (const name of [c.grading, c.lessonDays, c.teacherRow, c.priceRoom])
      fireEvent.click(button(new RegExp(name)));
    for (const fn of Object.values(on)) expect(fn).toHaveBeenCalledOnce();
    expect(screen.getByText('12 tadan 2 tasi band')).toBeTruthy();
    cleanup();
    wrap(groupView({ tab: 'setup', group: { ...group, status: 'finished' } }));
    expect(button(new RegExp(c.grading))).toBeTruthy();
    for (const name of [c.lessonDays, c.teacherRow, c.priceRoom])
      expect(screen.queryByRole('button', { name: new RegExp(name) })).toBeNull();
  });

  it('T-570: toʻrt ish — ruxsati yoʻgʻi va tugagan guruhda taklif, eʼlon koʻrinmaydi', () => {
    const invite = { key: 'invite', label: 'Taklif', icon: Star, onClick: vi.fn() };
    const all = { invite, onAnnounce: vi.fn(), onJournal: vi.fn(), onAttendance: vi.fn() };
    wrap(groupView(all));
    for (const name of ['Taklif', c.announce, c.journal, c.monthAttendance])
      fireEvent.click(button(name));
    for (const fn of [invite.onClick, all.onAnnounce, all.onJournal, all.onAttendance])
      expect(fn).toHaveBeenCalledOnce();
    cleanup();
    wrap(groupView({}));
    expect(button(c.journal)).toBeTruthy();
    for (const name of [c.announce, c.monthAttendance])
      expect(screen.queryByRole('button', { name })).toBeNull();
    cleanup();
    wrap(groupView({ ...all, group: { ...group, status: 'finished' } }));
    for (const name of ['Taklif', c.announce])
      expect(screen.queryByRole('button', { name })).toBeNull();
    expect(screen.getByText(new RegExp(`^${c.statuses.finished}`))).toBeTruthy();
  });

  it('T-570: bugungi dars kartasi holatga qarab', () => {
    const onNow = vi.fn();
    const l: HomeLesson = {
      id: 'l1',
      group: '',
      teacher: null,
      room: null,
      start: '15:00',
      end: '16:30',
      state: 'mark',
      came: 0,
      expected: 11,
    };
    wrap(groupView({ now: l, onNow }));
    expect(screen.getByText(c.now.unmarked)).toBeTruthy();
    fireEvent.click(button(c.now.mark));
    expect(onNow).toHaveBeenLastCalledWith('l1', true);
    cleanup();
    wrap(groupView({ now: { ...l, state: 'marked', came: 9 }, onNow }));
    expect(screen.queryByRole('button', { name: c.now.mark })).toBeNull();
    fireEvent.click(button(/9\/11 keldi/));
    expect(onNow).toHaveBeenLastCalledWith('l1', true);
    cleanup();
    wrap(groupView({ now: { ...l, state: 'cancelled' }, onNow }));
    fireEvent.click(button(new RegExp(c.now.cancelled)));
    expect(onNow).toHaveBeenLastCalledWith('l1', false);
    cleanup();
    wrap(groupView({}));
    expect(screen.queryByText(c.now.today)).toBeNull();
  });

  it('T-570: shu oy raqamlari; hech qaysisi yoʻq boʻlsa — koʻrinmaydi', () => {
    wrap(groupView({ numbers: { attendance: 87.6, homework: null, tests: 76.7 } }));
    const box = screen.getByRole('group', { name: 'Noyabr oyi oʻrtachasi' });
    expect(box.textContent).toBe('87,6%Davomat—Uyga vazifa76,7%Test');
    cleanup();
    wrap(groupView({ numbers: { attendance: null, homework: null, tests: null } }));
    expect(screen.queryByText(c.numbers.homework)).toBeNull();
  });

  const schedule = (initial: Parameters<typeof GroupScheduleView>[0]['initial'] = []) => {
    const onSave = vi.fn();
    const wa = wrap(
      <GroupScheduleView
        groupName="ENG-1"
        initial={initial}
        from="2026-11-24"
        today="2026-11-24"
        durationMin={90}
        saving={false}
        onSave={onSave}
      />,
    );
    return { wa, onSave };
  };

  it('jadval: kunlar va bitta vaqt, tugash kurs davomiyligidan', () => {
    const { wa, onSave } = schedule();
    fireEvent.click(button('Du'));
    fireEvent.click(button('Ch'));
    expect(wa.MainButton.params.is_active).toBe(false);
    fireEvent.change(screen.getByLabelText(c.start), { target: { value: '15:00' } });
    act(() => wa.MainButton.click());
    expect(onSave).toHaveBeenCalledWith('2026-11-24', [
      { weekday: 1, startTime: '15:00', endTime: '16:30' },
      { weekday: 3, startTime: '15:00', endTime: '16:30' },
    ]);
  });

  it('jadval: har kuni boshqa vaqt — saqlanadi, bitta kun oʻzgarsa qolgani joyida', () => {
    const { wa, onSave } = schedule([
      { weekday: 1, startTime: '09:00', endTime: '10:30' },
      { weekday: 6, startTime: '11:00', endTime: '12:30' },
    ]);
    expect(screen.getByRole('switch', { name: c.perDay }).getAttribute('aria-checked')).toBe(
      'true',
    );
    fireEvent.change(screen.getAllByLabelText(c.start)[1]!, { target: { value: '14:00' } });
    act(() => wa.MainButton.click());
    expect(onSave).toHaveBeenCalledWith('2026-11-24', [
      { weekday: 1, startTime: '09:00', endTime: '10:30' },
      { weekday: 6, startTime: '14:00', endTime: '15:30' },
    ]);
  });

  it('ustoz biriktirish: ustoz tanlanmasa yopiq', () => {
    const onSave = vi.fn();
    const wa = wrap(
      <GroupTeacherView
        groupName="ENG-1"
        teachers={[{ id: 't1', name: 'Karimov Anvar', groups: 2 }]}
        mainTeacherId={null}
        assistants={[]}
        from="2026-11-24"
        today="2026-11-24"
        saving={false}
        onSave={onSave}
        onEndAssistant={noop}
      />,
    );
    expect(wa.MainButton.params.is_active).toBe(false);
    fireEvent.click(screen.getByRole('radio', { name: /Karimov Anvar/ }));
    expect(wa.MainButton.params.text).toBe(c.moveTo.replace('{name}', 'Karimov Anvar'));
    act(() => wa.MainButton.click());
    expect(onSave).toHaveBeenCalledWith({ teacherId: 't1', role: 'main', from: '2026-11-24' });
  });

  it('yordamchi ustoz «Guruh ustozi» sahifasidan chiqariladi', () => {
    const onEndAssistant = vi.fn();
    wrap(
      <GroupTeacherView
        groupName="ENG-1"
        teachers={[]}
        mainTeacherId={null}
        assistants={group.teachers.filter((x) => x.role === 'assistant')}
        from="2026-11-24"
        today="2026-11-24"
        saving={false}
        onSave={noop}
        onEndAssistant={onEndAssistant}
      />,
    );
    fireEvent.click(screen.getByRole('radio', { name: c.assistant }));
    fireEvent.click(button(/Sodiqova Lola/));
    fireEvent.click(button(c.endAssistant));
    expect(onEndAssistant).toHaveBeenCalledWith('a2');
  });
});

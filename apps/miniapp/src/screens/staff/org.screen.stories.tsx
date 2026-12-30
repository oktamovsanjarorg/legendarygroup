import type { LessonDto } from '@lg/contracts';
import { DayStrip } from '@lg/ui-tg';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { QrCode } from 'lucide-react';
import { dayLessons, daySummary } from '../../data/attendance-day.js';
import { lessonActions } from '../../data/staff-calendar.js';
import { courseForm } from '../../data/staff-catalog.js';
import { emptyGroup } from '../../data/staff-groups.js';
import { weekDates } from '../../data/time.js';
import { stateStories } from '../story-kit.js';
import { AttendanceDayView, OldUnmarked } from './attendance-day.js';
import { GroupMonthView } from './attendance.js';
import { DayAbsentees } from './day-absentees.js';
import { HomeLessons } from './home-lessons.js';
import { CalendarView } from './calendar.js';
import { type LessonActionsProps, LessonSheet, LessonView } from './lesson-card.js';
import { LessonCancelView } from './lesson-cancel.js';
import { CatalogView, CourseFormView, courseRows, RoomFormView } from './catalog.js';
import { GroupFormView, GroupScheduleView } from './group-forms.js';
import { GroupTeacherView } from './group-teacher.js';
import { GroupGradingView } from './group-grading.js';
import type { HomeLesson } from '../../data/home-lessons.js';
import { GroupView, type GroupViewProps } from './group-view.js';
import { GroupsView } from './groups.js';
import { HolidaysView } from './holidays.js';
import { lesson } from './lists-mock.js';
import { ExtraLessonView, LessonReplaceView, LessonWhenView } from './lesson-forms.js';
import { cancelledLesson, course, day, group, groupItem, oldUnmarked, roster } from './org-mock.js';

const meta: Meta = { title: 'miniapp/Xodim/Guruh va darslar (MS-12, 13, 20, 21, 22)' };
export default meta;
type Story = StoryObj<typeof meta>;
const noop = () => undefined;
const today = '2026-11-24';
const rooms = [{ id: 'r1', name: '2-xona', capacity: 16 }];
const teachers = [{ id: 't1', name: 'Karimov Anvar' }];
const when = { date: today, startTime: '15:00', endTime: '16:30' };

const now: HomeLesson = {
  id: 'les1',
  group: group.name,
  teacher: 'Karimov Anvar',
  room: null,
  start: '15:00',
  end: '16:30',
  state: 'mark',
  came: 0,
  expected: 11,
};

const hit = (id: string, name: string, debt: bigint, absent: number) => ({
  id,
  name,
  code: `LG-${id}`,
  phone: '+998901234567',
  groups: [],
  debt,
  month: { absent, late: 0 },
  telegram: true,
  guardianTelegram: true,
});
const rosterMore = [
  ...roster,
  {
    enrollmentId: 'e3',
    studentId: 's3',
    code: 1003,
    fullName: 'Karimov Bekzod',
    state: 'active' as const,
  },
  {
    enrollmentId: 'e4',
    studentId: 's4',
    code: 1004,
    fullName: 'Toʻrayeva Nilufar',
    state: 'active' as const,
  },
];
const rosterTags = new Map([
  ['s1', hit('s1', 'Aliyev Jasur', 650_000n, 0)],
  ['s2', hit('s2', 'Rahimova Malika', 0n, 3)],
  ['s3', hit('s3', 'Karimov Bekzod', 1_300_000n, 4)],
  ['s4', hit('s4', 'Toʻrayeva Nilufar', 0n, 1)],
]);

const groups = (items: (typeof groupItem)[]) => (
  <GroupsView
    items={items}
    counts={{ g1: 9 }}
    tones={new Map([['g1', 'blue']])}
    tabCounts={{ current: items.length, finished: 3 }}
    filter="current"
    query=""
    canManage
    onFilter={noop}
    onQuery={noop}
    onOpen={noop}
    onAdd={noop}
  />
);
export const MS12_List: Story = { tags: ['primary'], render: () => groups([groupItem]) };
const forming = {
  ...groupItem,
  id: 'g2',
  name: 'Ingliz tili A1',
  status: 'forming' as const,
  mainTeacher: null,
  slots: [],
};
export const MS12_Forming: Story = { render: () => groups([groupItem, forming]) };
export const MS12_Empty: Story = { render: () => groups([]) };
const card = (over: Partial<GroupViewProps>) => (
  <GroupView
    group={group}
    today={today}
    tab="students"
    onTab={noop}
    now={now}
    onNow={noop}
    numbers={{ attendance: 87.6, homework: 77.6, tests: 76.7 }}
    month="Noyabr"
    roster={rosterMore}
    tags={rosterTags}
    lessons={[lesson]}
    tests={null}
    canManage
    busy={false}
    invite={{ key: 'invite', label: 'Taklif va QR', icon: QrCode, onClick: noop }}
    onAnnounce={noop}
    onEdit={noop}
    onSchedule={noop}
    onTeacher={noop}
    onGrading={noop}
    onStatus={noop}
    onStudent={noop}
    onLesson={noop}
    onAttendance={noop}
    onJournal={noop}
    {...over}
  />
);
export const MS12_Card: Story = { render: () => card({}) };
export const MS12_CardMarked: Story = {
  render: () => card({ now: { ...now, state: 'marked', came: 9 } }),
};
export const MS12_CardLoading: Story = {
  render: () => card({ now: 'loading', roster: undefined, numbers: undefined }),
};
export const MS12_Setup: Story = { render: () => card({ tab: 'setup' }) };
export const MS12_SetupReadOnly: Story = { render: () => card({ tab: 'setup', canManage: false }) };
export const MS20_New: Story = {
  render: () => (
    <GroupFormView
      today={today}
      title="Yangi guruh"
      mode="create"
      startLocked={false}
      form={emptyGroup(today)}
      courses={[course]}
      rooms={rooms}
      teachers={teachers}
      saving={false}
      onForm={noop}
      onSave={noop}
    />
  ),
};
export const MS20_Schedule: Story = {
  render: () => (
    <GroupScheduleView
      groupName="IELTS A1"
      today={today}
      initial={group.slots}
      from={today}
      durationMin={90}
      saving={false}
      onSave={noop}
    />
  ),
};
export const MS20_Teacher: Story = {
  render: () => (
    <GroupTeacherView
      groupName="IELTS A1"
      teachers={teachers.map((x) => ({ ...x, groups: 2 }))}
      mainTeacherId={null}
      assistants={[]}
      from={today}
      today={today}
      saving={false}
      onSave={noop}
      onEndAssistant={noop}
    />
  ),
};
export const MS21_Courses: Story = {
  render: () => (
    <CatalogView
      courses={courseRows([course])}
      rooms={[
        { id: 'r1', title: '1-xona', subtitle: '20 kishi' },
        { id: 'r2', title: '2-xona', subtitle: '16 kishi' },
      ]}
      filter="active"
      onFilter={noop}
      onCourse={noop}
      onRoom={noop}
      onAddCourse={noop}
      onAddRoom={noop}
      onHolidays={noop}
    />
  ),
};
export const MS21_Course: Story = {
  render: () => (
    <CourseFormView
      title={course.name}
      form={courseForm(course)}
      saving={false}
      onForm={noop}
      onSave={noop}
      onArchive={noop}
    />
  ),
};
export const MS21_Room: Story = {
  render: () => (
    <RoomFormView
      title="2-xona"
      initial={{ name: '2-xona', capacity: 16 }}
      saving={false}
      onSave={noop}
      onArchive={noop}
    />
  ),
};
export const MS22_Week: Story = {
  render: () => (
    <CalendarView
      range="23–29-noy"
      tones={new Map([['g1', 'teal']])}
      now={(l) => l.id === 'les3'}
      week={weekDates(today).map((d, i) => ({
        date: d,
        day: Number(d.slice(8)),
        busy: i < 6,
        count: i < 6 ? (i % 3) + 1 : 0,
      }))}
      selected="2026-11-26"
      today={today}
      lessons={[
        lesson,
        {
          ...lesson,
          id: 'les3',
          startTime: '17:00',
          endTime: '18:30',
          kind: 'extra',
          isSubstitute: true,
          teacher: { id: 't2', name: 'Sodiqova Lola' },
        },
        { ...cancelledLesson, startTime: '19:00', endTime: '20:00' },
      ]}
      onSelect={noop}
      onWeek={noop}
      onOpen={noop}
      onExtra={noop}
    />
  ),
};
export const MS22_Empty: Story = {
  render: () => (
    <CalendarView
      range="23–29-noy"
      tones={new Map([['g1', 'teal']])}
      now={(l) => l.id === 'les3'}
      week={weekDates(today).map((d) => ({ date: d, day: Number(d.slice(8)) }))}
      selected={today}
      today={today}
      lessons={[]}
      onSelect={noop}
      onWeek={noop}
      onOpen={noop}
      onExtra={noop}
    />
  ),
};
const actions = (l: LessonDto): LessonActionsProps => ({
  lesson: l,
  can: lessonActions(l, '2026-11-26', new Date('2026-11-26T18:00:00+05:00')),
  tells: true,
  busy: false,
  onAttendance: noop,
  onGrades: noop,
  onGroup: noop,
  onCancel: noop,
  onMove: noop,
  onMakeup: noop,
  onReplace: noop,
  onRestore: noop,
});
export const MS22_Lesson: Story = { render: () => <LessonView {...actions(lesson)} /> };
/** T-569: telefonda dars bosilganda chiqadigan oyna. */
export const MS22_Sheet: Story = {
  render: () => <LessonSheet {...actions(lesson)} today="2026-11-26" onClose={noop} />,
};
export const MS22_SheetCancelled: Story = {
  render: () => <LessonSheet {...actions(cancelledLesson)} today="2026-11-24" onClose={noop} />,
};
const cancel = { lesson, saving: false, unsent: false, onSave: noop, onResend: noop };
export const MS22_Cancel: Story = {
  render: () => <LessonCancelView {...cancel} audience={{ count: 14, failed: false }} />,
};
export const MS22_CancelUnsent: Story = {
  render: () => <LessonCancelView {...cancel} unsent audience={{ count: 14, failed: false }} />,
};
export const MS22_Move: Story = {
  render: () => (
    <LessonWhenView
      mode="move"
      subtitle="IELTS A1 · payshanba, 26-noyabr, 15:00"
      initial={when}
      today={today}
      rooms={rooms}
      saving={false}
      onSave={noop}
    />
  ),
};
export const MS22_Replace: Story = {
  render: () => (
    <LessonReplaceView
      subtitle="IELTS A1 · payshanba, 26-noyabr, 15:00"
      ownTeacherId={null}
      teachers={teachers}
      rooms={rooms}
      teacherId={null}
      roomId={null}
      saving={false}
      onSave={noop}
    />
  ),
};
export const MS22_Extra: Story = {
  render: () => (
    <ExtraLessonView
      groups={[groupItem]}
      rooms={rooms}
      initial={when}
      today={today}
      saving={false}
      onSave={noop}
    />
  ),
};
export const MS22_Holidays: Story = {
  render: () => (
    <HolidaysView
      year={2026}
      today={today}
      items={[{ date: '2026-12-08', name: 'Konstitutsiya kuni' }]}
      saving={false}
      onYear={noop}
      onAdd={noop}
      onDelete={noop}
    />
  ),
};
const dayList = dayLessons(day, new Date('2026-11-24T11:30:00+05:00'));
const dayStory = (lessons: typeof dayList, absentees: typeof day.absentees) => (
  <AttendanceDayView
    date={today}
    today={today}
    week={
      <DayStrip
        days={weekDates(today).map((d, i) => ({ date: d, day: 23 + i, count: i % 4 }))}
        selected={today}
        today={today}
        onSelect={noop}
      />
    }
    summary={daySummary(lessons)}
    monthPct="89,5%"
    onMonth={noop}
    onPickDay={noop}
    lessons={
      <HomeLessons
        date={today}
        today={today}
        lessons={lessons}
        failed={false}
        onRetry={noop}
        onMark={noop}
        onOpen={noop}
        note={(l) => [l.teacher ?? '', `${l.expected} kishi`].filter(Boolean)}
        markNow
      />
    }
    old={<OldUnmarked items={[oldUnmarked]} onMark={noop} />}
    absentees={
      <DayAbsentees
        date={today}
        today={today}
        items={absentees}
        summary={daySummary(lessons)}
        onStudent={noop}
      />
    }
  />
);
/** T-567: davomat olingan va kutayotgan darslar, kelmaganlar. */
export const MS13_Day: Story = {
  tags: ['primary'],
  render: () => dayStory(dayList, day.absentees),
};
/** Hali hech bir darsda olinmagan. */
export const MS13_DayWaiting: Story = {
  render: () =>
    dayStory(
      dayList.map((l) => ({ ...l, state: 'mark' as const })),
      [],
    ),
};
export const MS13_Month: Story = {
  render: () => (
    <GroupMonthView
      groupName="IELTS A1"
      period="2026-11"
      current="2026-11"
      students={[{ id: 's1', name: 'Aliyev Jasur', came: 7, total: 9 }]}
      lessons={[
        { id: 'l1', date: today, startTime: '15:00', cancelled: false, came: 10, total: 12 },
      ]}
      today={today}
      onStep={noop}
      onStudent={noop}
      onLesson={noop}
    />
  ),
};
export const Loading: Story = stateStories.Loading;
export const Error: Story = stateStories.Error;
export const Forbidden: Story = stateStories.Forbidden;

export const MS12a_Grading: Story = {
  render: () => (
    <GroupGradingView
      groupName="ENG-1 · Ingliz tili"
      initial={{ scale: '0_5', kinds: ['homework', 'activity'] }}
      saving={false}
      onSave={noop}
    />
  ),
};

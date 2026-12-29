import type { Meta, StoryObj } from '@storybook/react-vite';
import { miniappMessages as t } from '@lg/i18n';
import { RowButton } from '@lg/ui-tg';
import { OfflineFrame, stateStories, TabRoot } from '../story-kit.js';
import { GroupView } from './group.js';
import { GroupsView } from './groups.js';
import { GROUP_STUDENTS, GROUPS } from './mock.js';
import { GROUP_ROWS, HOME_TODAY, TEACHER_STUDENTS } from './mock-home.js';
import { TeacherStudentsView, type TeacherStudentsProps } from './students.js';

const noop = () => undefined;
const meta: Meta = { title: 'miniapp/Ustoz/MT-04–05 Oʻquvchilar va guruh' };
export default meta;
type Story = StoryObj<typeof meta>;

const main = GROUPS[0] ?? {
  id: 'g',
  name: 'Guruh',
  courseName: 'Kurs',
  studentCount: 0,
  role: 'main' as const,
};
const assistant = GROUPS[2] ?? main;

const students = (over: Partial<TeacherStudentsProps> = {}) => (
  <TeacherStudentsView
    today={HOME_TODAY}
    groups={GROUP_ROWS}
    students={TEACHER_STUDENTS}
    onGroup={noop}
    onStudent={noop}
    invite={() => (
      <RowButton tone="soft" onClick={noop}>
        {t.teacherStudents.invite}
      </RowButton>
    )}
    {...over}
  />
);

export const MT04_List: Story = {
  tags: ['primary'],
  render: () => <TabRoot active="/groups">{students()}</TabRoot>,
};
/** Guruhlar keldi, oʻquvchilar yuklanyapti. */
export const MT04_ListLoading: Story = {
  render: () => <TabRoot active="/groups">{students({ students: undefined })}</TabRoot>,
};
export const MT04_NoStudents: Story = {
  render: () => <TabRoot active="/groups">{students({ students: [] })}</TabRoot>,
};
export const MT04_Offline: Story = { render: () => <OfflineFrame>{students()}</OfflineFrame> };
/** Eʼlon uchun guruh tanlash (`/pick/announce`). */
export const PickGroup: Story = {
  render: () => <GroupsView groups={GROUPS} onOpen={noop} title={t.pickGroup.announce} />,
};
export const MT05_MainTeacher: Story = {
  tags: ['primary'],
  render: () => (
    <GroupView
      group={main}
      students={GROUP_STUDENTS}
      onStudent={noop}
      onTests={noop}
      onJournal={noop}
      onAnnounce={noop}
    />
  ),
};
/** Yordamchi ustozda e'lon yo'q (MT-10 — faqat main). */
export const MT05_Assistant: Story = {
  render: () => (
    <GroupView
      group={assistant}
      students={GROUP_STUDENTS}
      onStudent={noop}
      onTests={noop}
      onJournal={noop}
      onAnnounce={noop}
    />
  ),
};
export const MT05_Empty: Story = {
  render: () => (
    <GroupView group={main} students={[]} onStudent={noop} onTests={noop} onJournal={noop} />
  ),
};
// CSF indekseri destrukturlashni tanimaydi — har holat alohida eksport.
export const Loading: Story = stateStories.Loading;
export const Error: Story = stateStories.Error;
export const Forbidden: Story = stateStories.Forbidden;

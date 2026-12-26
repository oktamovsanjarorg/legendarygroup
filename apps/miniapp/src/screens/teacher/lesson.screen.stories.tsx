import { errorMessages } from '@lg/i18n';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { OfflineFrame, stateStories } from '../story-kit.js';
import { SummaryCard } from './lesson-parts.js';
import { LessonView } from './lesson.js';
import { LESSON, LONG_ROSTER, QUIET_UNTIL, REASON_MARKS, REASON_ROSTER, ROSTER } from './mock.js';

const save = () => Promise.resolve({ quietUntil: QUIET_UNTIL, offline: false });
const GRADES = {
  scale: '0_5',
  kinds: ['homework'],
  saved: { 's1:homework': 5 },
  date: '2026-11-12',
} as const;
const TWO_KINDS = { ...GRADES, kinds: ['homework', 'activity'] } as const;
const ALL_PRESENT = Object.fromEntries(ROSTER.map((s) => [s.id, { kind: 'present' as const }]));
const meta: Meta = { title: 'miniapp/Ustoz/MT-02 Dars (davomat + baho)' };
export default meta;
type Story = StoryObj<typeof meta>;

/** T-217: ochilganda hamma «keldi», baho ism ostida; MainButton «Saqlash · 19/20 keldi». */
export const Default: Story = {
  tags: ['primary'],
  render: () => (
    <LessonView
      lesson={LESSON}
      students={ROSTER}
      grades={GRADES}
      gradesLocked={false}
      onSave={save}
      onResults={() => undefined}
    />
  ),
};
/** 0–100: baho katagi ism yonida; kelmaganda sabab, kechikdi, oldindan aytgan (BR-31a). */
export const Hundred: Story = {
  tags: ['primary'],
  render: () => (
    <LessonView
      lesson={LESSON}
      students={REASON_ROSTER}
      saved={REASON_MARKS}
      grades={{ ...GRADES, scale: '0_100', saved: { 's1:homework': 87 } }}
      gradesLocked={false}
      onSave={save}
      onResults={() => undefined}
    />
  ),
};
/** Guruhda ikki baho turi — tepada tur tanlovi. */
export const TwoKinds: Story = {
  render: () => (
    <LessonView
      lesson={LESSON}
      students={ROSTER}
      grades={TWO_KINDS}
      gradesLocked={false}
      onSave={save}
    />
  ),
};
/** Baholash yoqilmagan — faqat davomat. */
export const AttendanceOnly: Story = {
  render: () => (
    <LessonView
      lesson={LESSON}
      students={ROSTER}
      grades={null}
      gradesLocked={false}
      onSave={save}
    />
  ),
};
/** Saqlangach: xulosa kartochkasi. */
export const Saved: Story = {
  render: () => (
    <>
      <div className="pt-3">
        <SummaryCard
          s={{
            present: 18,
            total: 20,
            absent: ['Aliyeva Madina', 'Karimova Zarina'],
            grades: 6,
            quietUntil: QUIET_UNTIL,
            offline: false,
          }}
        />
      </div>
      <LessonView
        lesson={LESSON}
        students={ROSTER}
        saved={ALL_PRESENT}
        grades={GRADES}
        gradesLocked={false}
        onSave={save}
      />
    </>
  ),
};
export const SavedOffline: Story = {
  render: () => (
    <OfflineFrame>
      <SummaryCard
        s={{
          present: 19,
          total: 20,
          absent: ['Aliyeva Madina'],
          grades: 2,
          quietUntil: null,
          offline: true,
        }}
      />
    </OfflineFrame>
  ),
};
/** BR-30/37: o'tgan dars — faqat ko'rish. */
export const Locked: Story = {
  render: () => (
    <LessonView
      lesson={LESSON}
      students={ROSTER}
      saved={ALL_PRESENT}
      attendanceLocked={errorMessages.ATTENDANCE_LOCKED_PAST}
      grades={GRADES}
      gradesLocked
      onSave={save}
    />
  ),
};
export const Saving: Story = {
  render: () => (
    <LessonView
      lesson={LESSON}
      students={ROSTER}
      grades={GRADES}
      gradesLocked={false}
      saving
      onSave={save}
    />
  ),
};
export const LongNames: Story = {
  render: () => (
    <LessonView
      lesson={LESSON}
      students={LONG_ROSTER}
      grades={GRADES}
      gradesLocked={false}
      onSave={save}
    />
  ),
};
export const Empty: Story = {
  render: () => (
    <LessonView lesson={LESSON} students={[]} grades={GRADES} gradesLocked={false} onSave={save} />
  ),
};
// CSF indekseri destrukturlashni tanimaydi — har holat alohida eksport.
export const Loading: Story = stateStories.Loading;
export const Error: Story = stateStories.Error;
export const Forbidden: Story = stateStories.Forbidden;

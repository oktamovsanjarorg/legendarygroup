import type { Meta, StoryObj } from '@storybook/react-vite';
import { OfflineFrame, stateStories } from '../story-kit.js';
import { SummaryCard } from './lesson-parts.js';
import { LessonView } from './lesson.js';
import { LESSON, LONG_ROSTER, QUIET_UNTIL, REASON_MARKS, REASON_ROSTER, ROSTER } from './mock.js';

const DAY = '2026-11-12';
const save = () => Promise.resolve({ quietUntil: QUIET_UNTIL, offline: false });
const GRADES = {
  scale: '0_5',
  kinds: ['homework'],
  saved: { 's1:homework': 5 },
  date: DAY,
} as const;
const TWO_KINDS = {
  ...GRADES,
  scale: '0_100',
  kinds: ['homework', 'activity'],
  saved: { 's1:homework': 90, 's1:activity': 80, 's2:activity': 75 },
  comments: { s3: [{ id: 'c1', text: '3-misolni qayta ishlasin', visibility: 'guardian' }] },
} as const;
/** Sana qatori (T-566): kechagi dars ochiq, bugungisi oldinda. */
const day = (id: string, date: string, state: 'marked' | 'unmarked') => ({
  id,
  date,
  startTime: '14:00',
  endTime: '15:30',
  state,
});
const PAST = day('l3', '2026-11-10', 'marked');
const DATES = {
  lessons: [day('l1', '2026-11-05', 'marked'), day('l2', '2026-11-07', 'unmarked'), PAST],
  open: PAST,
  onOpen: () => undefined,
};
const ALL_PRESENT = Object.fromEntries(ROSTER.map((s) => [s.id, { kind: 'present' as const }]));
const meta: Meta = { title: 'miniapp/Ustoz/MT-02 Dars (davomat + baho)' };
export default meta;
type Story = StoryObj<typeof meta>;

/** T-217: ochilganda hamma «keldi», yonida baho katagi; pastda «Saqlash · 19/20 keldi». */
export const Default: Story = {
  tags: ['primary'],
  render: () => (
    <LessonView
      today={DAY}
      lesson={LESSON}
      students={ROSTER}
      grades={GRADES}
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
      today={DAY}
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
/** Ikki baho turi: katakda uy vazifasi, ilgari qoʻyilgan faollik — ism tagida; yozilgan izoh. */
export const TwoKinds: Story = {
  render: () => (
    <LessonView today={DAY} lesson={LESSON} students={ROSTER} grades={TWO_KINDS} onSave={save} />
  ),
};
/** Baholash yoqilmagan — davomat va izoh. */
export const AttendanceOnly: Story = {
  render: () => (
    <LessonView
      today={DAY}
      lesson={LESSON}
      students={ROSTER}
      grades={{ ...GRADES, kinds: [] }}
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
            comments: 1,
            quietUntil: QUIET_UNTIL,
            offline: false,
          }}
        />
      </div>
      <LessonView
        today={DAY}
        lesson={LESSON}
        students={ROSTER}
        saved={ALL_PRESENT}
        grades={GRADES}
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
          comments: 0,
          quietUntil: null,
          offline: true,
        }}
      />
    </OfflineFrame>
  ),
};
/** BR-30: kechagi dars — ustoz 3 kun tuzata oladi. */
export const Yesterday: Story = {
  render: () => (
    <LessonView
      today={DAY}
      lesson={LESSON}
      students={ROSTER}
      saved={ALL_PRESENT}
      attendanceNote="Davomatni 28-dekabrgacha tuzatsa boʻladi."
      grades={GRADES}
      onSave={save}
    />
  ),
};
/** T-566: sana qatori bilan oʻtgan kun; belgi oʻzgarsa «Saqlash» ustida sabab qatori chiqadi. */
export const PastDay: Story = {
  tags: ['primary'],
  render: () => (
    <LessonView
      today={DAY}
      lesson={LESSON}
      students={ROSTER}
      saved={ALL_PRESENT}
      grades={GRADES}
      dates={DATES}
      onSave={save}
    />
  ),
};
/** BR-30/37: o'tgan dars — davomat yopiq, baho ochiq. */
export const Locked: Story = {
  render: () => (
    <LessonView
      today={DAY}
      lesson={LESSON}
      students={ROSTER}
      saved={ALL_PRESENT}
      attendanceLocked="Davomat yopilgan"
      grades={GRADES}
      onSave={save}
    />
  ),
};
export const Saving: Story = {
  render: () => (
    <LessonView
      today={DAY}
      lesson={LESSON}
      students={ROSTER}
      grades={GRADES}
      saving
      onSave={save}
    />
  ),
};
export const LongNames: Story = {
  render: () => (
    <LessonView today={DAY} lesson={LESSON} students={LONG_ROSTER} grades={GRADES} onSave={save} />
  ),
};
export const Empty: Story = {
  render: () => (
    <LessonView today={DAY} lesson={LESSON} students={[]} grades={GRADES} onSave={save} />
  ),
};
// CSF indekseri destrukturlashni tanimaydi — har holat alohida eksport.
export const Loading: Story = stateStories.Loading;
export const Error: Story = stateStories.Error;
export const Forbidden: Story = stateStories.Forbidden;

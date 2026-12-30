import type { Meta, StoryObj } from '@storybook/react-vite';
import { STUDENT_TABS, TabRoot } from '../story-kit.js';
import { LESSON, OPEN_TESTS } from './mock.js';
import { ParentBarView, ResultsLockedView } from './parent-link.js';
import { StudentTodayView } from './today.js';
import { OpenTestsSection } from './today-tests.js';

const noop = () => undefined;

const meta: Meta = { title: 'miniapp/Oʻquvchi/Ota-ona ulanmagan' };
export default meta;
type Story = StoryObj<typeof meta>;

/** «Bugun» ochiq: tepada doimiy yozuv, oxirgi natija yoʻq. */
export const Bugun: Story = {
  render: () => (
    <TabRoot active="/" tabs={STUDENT_TABS}>
      <ParentBarView onLink={noop} />
      <StudentTodayView
        studentName="Anvar"
        todayStatus={{ kind: 'pending', at: new Date('2026-11-18T14:00:00+05:00') }}
        todayLessons={[LESSON]}
        week={{ total: 3, left: 2, upcoming: [{ ...LESSON, id: 'l2', date: '2026-11-20' }] }}
        onSchedule={noop}
        tests={
          <OpenTestsSection
            items={OPEN_TESTS}
            nowMs={Date.parse('2026-11-18T08:00:00Z')}
            onOpen={noop}
          />
        }
      />
    </TabRoot>
  ),
};

const locked = { notYet: false, onInvite: noop };

/** «Natijalar» va test natijasi oʻrnida. */
export const Natijalar: Story = {
  render: () => (
    <TabRoot active="/results" tabs={STUDENT_TABS}>
      <ParentBarView onLink={noop} />
      <ResultsLockedView {...locked} onCheck={noop} />
    </TabRoot>
  ),
};

/** Havola yaratildi, «Tekshirish» bosildi — hali ulanmagan. */
export const HavolaYuborildi: Story = {
  render: () => (
    <TabRoot active="/results" tabs={STUDENT_TABS}>
      <ParentBarView onLink={noop} />
      <ResultsLockedView {...locked} notYet onCheck={noop} />
    </TabRoot>
  ),
};

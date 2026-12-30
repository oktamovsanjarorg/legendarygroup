import { miniappMessages as t } from '@lg/i18n';
import { DeskButton, DeskHeader, DeskPage } from '@lg/ui-tg';
import { Plus } from 'lucide-react';
import { type GridLesson, WeekGrid, type WeekGridProps } from '../common/week-grid.js';
import { WeekSwitch } from './calendar-week.js';

const c = t.staffCalendar;
const w = t.deskPages.week;

export interface CalendarGridProps extends WeekGridProps {
  /** Hafta oraligʻi (`weekRange`). */
  range: string;
  showToday: boolean;
  onToday: () => void;
  onWeek: (step: -1 | 1) => void;
  onExtra: () => void;
}

export const lessonCount = (lessons: readonly GridLesson[]): number =>
  lessons.filter((l) => !l.off).length;

/** MS-22 kompyuterda: butun hafta bitta toʻrda. */
export function CalendarGridView(p: CalendarGridProps) {
  return (
    <DeskPage>
      <DeskHeader title={c.title} sub={w.sub.replace('{n}', String(lessonCount(p.lessons)))}>
        <WeekSwitch label={p.range} showToday={p.showToday} onToday={p.onToday} onWeek={p.onWeek} />
        <DeskButton icon={Plus} onClick={p.onExtra}>
          {c.extra}
        </DeskButton>
      </DeskHeader>
      <WeekGrid days={p.days} today={p.today} lessons={p.lessons} onOpen={p.onOpen} />
    </DeskPage>
  );
}

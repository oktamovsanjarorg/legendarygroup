import { miniappMessages as t } from '@lg/i18n';
import { DeskHeader, DeskPage } from '@lg/ui-tg';
import { WeekGrid, type WeekGridProps } from '../common/week-grid.js';
import { WeekSwitch } from '../staff/calendar-week.js';

export interface ScheduleGridProps extends WeekGridProps {
  range: string;
  /** Ota-onada — farzand ismi; yoʻq boʻlsa — darslar soni. */
  sub?: string | undefined;
  showToday: boolean;
  onToday: () => void;
  onWeek: (step: -1 | 1) => void;
}

/** MT-09 kompyuterda: ustozning butun haftasi bitta toʻrda. */
export function ScheduleGridView(p: ScheduleGridProps) {
  return (
    <DeskPage>
      <DeskHeader
        title={t.schedule.title}
        sub={p.sub ?? t.deskPages.week.sub.replace('{n}', String(p.lessons.length))}
      >
        <WeekSwitch label={p.range} showToday={p.showToday} onToday={p.onToday} onWeek={p.onWeek} />
      </DeskHeader>
      <WeekGrid days={p.days} today={p.today} lessons={p.lessons} onOpen={p.onOpen} />
    </DeskPage>
  );
}

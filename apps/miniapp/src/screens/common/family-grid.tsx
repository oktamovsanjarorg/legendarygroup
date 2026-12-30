import { markLabel } from '@lg/ui-tg';
import { groupTones } from '../../data/group-tones.js';
import { ScheduleGridView } from '../teacher/schedule-grid.js';
import type { FamilyScheduleProps } from './family-lessons.js';
import { weekRange } from '../staff/calendar-week.js';

/** M-STU-02 / MG-10 kompyuterda: butun hafta bitta toʻrda, davomat belgisi darsning oʻzida. */
export function FamilyGridView(p: FamilyScheduleProps) {
  const days = p.days.map((d) => d.date);
  const tones = groupTones(p.lessons.map((l) => ({ id: l.group, name: l.group })));
  return (
    <ScheduleGridView
      range={weekRange(days[0] ?? p.selected, days.at(-1) ?? p.selected)}
      showToday={!days.includes(p.today)}
      onToday={p.onToday}
      onWeek={p.onWeek}
      sub={p.subtitle}
      days={days}
      today={p.today}
      lessons={p.lessons.map((l) => ({
        id: l.id,
        date: l.date,
        start: l.start,
        end: l.end,
        title: l.group,
        lines: [l.teacher, l.room, l.mark && markLabel(l.mark.status)].filter((x): x is string =>
          Boolean(x),
        ),
        tone: tones.get(l.group),
        off: false,
        now: l.phase === 'now',
      }))}
    />
  );
}

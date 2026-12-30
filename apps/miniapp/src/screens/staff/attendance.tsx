import { formatYmd, miniappMessages as t } from '@lg/i18n';
import { ListItem, Section } from '@lg/ui-tg';
import type { GroupMonthRow } from '../../data/staff-attendance.js';
import { EmptyRow, Screen } from './form-kit.js';
import { PeriodBar } from './kit.js';

const c = t.staffAttendance;

export interface GroupMonthViewProps {
  groupName: string;
  period: string;
  current: string;
  students: readonly GroupMonthRow[];
  lessons: readonly {
    id: string;
    date: string;
    startTime: string;
    cancelled: boolean;
    came: number;
    total: number;
  }[];
  today: string;
  onStep: (step: -1 | 1) => void;
  onStudent: (id: string) => void;
  onLesson: (id: string) => void;
}

/** Guruhning oylik davomati (W-12 mobil): o'quvchi va dars kesimida. */
export function GroupMonthView(p: GroupMonthViewProps) {
  const count = (came: number, total: number) =>
    c.marked.replace('{p}', String(came)).replace('{n}', String(total));
  const past = p.lessons.filter((l) => l.date <= p.today);
  return (
    <Screen title={p.groupName} subtitle={c.month}>
      <PeriodBar period={p.period} current={p.current} onStep={p.onStep} />
      <Section title={c.perStudent}>
        {p.students.length === 0 && <EmptyRow text={c.noStudents} />}
        {p.students.map((s) => (
          <ListItem
            key={s.id}
            title={s.name}
            after={
              s.total > 0
                ? c.came.replace('{p}', String(s.came)).replace('{n}', String(s.total))
                : c.noMarks
            }
            chevron
            onClick={() => p.onStudent(s.id)}
          />
        ))}
      </Section>
      <Section title={c.perLesson}>
        {past.length === 0 && <EmptyRow text={c.empty} />}
        {past.map((l) => (
          <ListItem
            key={l.id}
            title={`${formatYmd(l.date)} · ${l.startTime.slice(0, 5)}`}
            after={l.cancelled ? c.cancelled : l.total > 0 ? count(l.came, l.total) : c.unmarked}
            onClick={l.cancelled ? undefined : () => p.onLesson(l.id)}
          />
        ))}
      </Section>
    </Screen>
  );
}

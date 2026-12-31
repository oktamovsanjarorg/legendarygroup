import { formatYmd, miniappMessages as t } from '@lg/i18n';
import { Avatar, type IconTone, ListItem, Section, Segmented } from '@lg/ui-tg';
import { useState } from 'react';
import type { GroupMonth } from '../../data/group-month.js';
import type { GroupMonthRow } from '../../data/staff-attendance.js';
import { useDeskList } from '../../desk/pane.js';
import { EmptyRow } from './form-kit.js';
import { GroupMonthDesk } from './group-month-desk.js';
import { MonthHead } from './month-head.js';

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
  /** Kunma-kun belgilar (kompyuterdagi jadval). */
  marks?: GroupMonth;
  onStep: (step: -1 | 1) => void;
  onStudent: (id: string) => void;
  onLesson: (id: string) => void;
}

const shareTone = (came: number, total: number): IconTone => {
  const part = came / total;
  if (part >= 0.9) return 'green';
  return part >= 0.7 ? 'amber' : 'red';
};

/** Har oʻquvchi: nechta darsga kelgani son va chiziqda — kim koʻp qoldirgani darrov koʻrinadi. */
function ByStudent(p: Pick<GroupMonthViewProps, 'students' | 'onStudent'>) {
  return (
    <Section>
      {p.students.length === 0 && <EmptyRow text={c.noStudents} />}
      {p.students.map((s) => (
        <ListItem
          key={s.id}
          before={<Avatar name={s.name} colorKey={s.id} />}
          title={s.name}
          subtitle={s.total > 0 ? undefined : c.noMarks}
          bar={
            s.total > 0
              ? { percent: (s.came / s.total) * 100, tone: shareTone(s.came, s.total) }
              : undefined
          }
          count={s.total > 0 ? `${s.came}/${s.total}` : undefined}
          onClick={() => p.onStudent(s.id)}
        />
      ))}
    </Section>
  );
}

function ByLesson(p: Pick<GroupMonthViewProps, 'lessons' | 'today' | 'onLesson'>) {
  const past = p.lessons.filter((l) => l.date <= p.today);
  const count = (came: number, total: number) =>
    c.marked.replace('{p}', String(came)).replace('{n}', String(total));
  return (
    <Section>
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
  );
}

type Part = 'students' | 'lessons';

/** Guruhning oylik davomati (W-12 mobil): o'quvchi va dars kesimida. */
export function GroupMonthView(p: GroupMonthViewProps) {
  return useDeskList() ? <GroupMonthDesk {...p} /> : <GroupMonthList {...p} />;
}

function GroupMonthList(p: GroupMonthViewProps) {
  const [part, setPart] = useState<Part>('students');
  return (
    <main className="flex flex-col gap-4 px-3.5 pt-3 pb-6 desk:w-full desk:max-w-2xl">
      <div className="flex flex-col gap-1">
        <MonthHead title={c.month} period={p.period} current={p.current} onStep={p.onStep} />
        <p className="px-1 text-sm text-text-muted">{p.groupName}</p>
      </div>
      <Segmented<Part>
        label={c.month}
        value={part}
        options={[
          { value: 'students', label: t.staffGroups.students },
          { value: 'lessons', label: t.staffGroups.tabLessons },
        ]}
        onChange={setPart}
      />
      {part === 'students' ? <ByStudent {...p} /> : <ByLesson {...p} />}
    </main>
  );
}

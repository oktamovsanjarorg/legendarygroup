import { formatYmd, miniappMessages as t } from '@lg/i18n';
import {
  DataTable,
  type DeskColumn,
  DeskFilters,
  DeskHeader,
  DeskPage,
  EmptyState,
  Segmented,
  useClientSort,
} from '@lg/ui-tg';
import { useState } from 'react';
import type { GroupMonth } from '../../data/group-month.js';
import type { GroupMonthRow } from '../../data/staff-attendance.js';
import { DayHead, Marks } from '../common/roster-table.js';
import type { GroupMonthViewProps } from './attendance.js';
import { PeriodSwitch } from './month-head.js';
import { Who } from './payments-unpaid.js';

const c = t.staffAttendance;
const h = t.deskPages.lists;
type Lesson = GroupMonthViewProps['lessons'][number];

function ByStudent({ p, month }: { p: GroupMonthViewProps; month: GroupMonth }) {
  const table = useClientSort(
    p.students,
    (s, key) => (key === 'came' ? (s.total > 0 ? s.came / s.total : -1) : s.name),
    { key: 'name', dir: 'asc' },
  );
  const columns: DeskColumn<GroupMonthRow>[] = [
    { key: 'name', head: t.deskTables.student, sort: 'asc', cell: (s) => <Who name={s.name} /> },
    {
      key: 'days',
      head: '',
      headNode: <DayHead days={month.days} today={p.today} />,
      cell: (s) => <Marks days={month.days} month={month.of(s.id)} />,
    },
    {
      key: 'came',
      head: h.came,
      sort: 'asc',
      align: 'right',
      cell: (s) => <b className="tabular-nums">{s.total > 0 ? `${s.came}/${s.total}` : '—'}</b>,
    },
  ];
  return (
    <DataTable
      label={c.month}
      columns={columns}
      rows={table.rows}
      rowKey={(s) => s.id}
      sort={table.sort}
      onSort={table.onSort}
      onOpen={(s) => p.onStudent(s.id)}
      empty={<EmptyState title={c.noStudents} />}
    />
  );
}

function ByLesson({ p }: { p: GroupMonthViewProps }) {
  const columns: DeskColumn<Lesson>[] = [
    { key: 'date', head: h.date, cell: (l) => <b>{formatYmd(l.date)}</b> },
    { key: 'time', head: h.time, cell: (l) => l.startTime.slice(0, 5) },
    {
      key: 'came',
      head: h.came,
      align: 'right',
      cell: (l) => {
        if (l.cancelled) return c.cancelled;
        if (l.total === 0) return c.unmarked;
        return c.marked.replace('{p}', String(l.came)).replace('{n}', String(l.total));
      },
    },
  ];
  return (
    <div className="max-w-2xl">
      <DataTable
        label={t.staffGroups.tabLessons}
        columns={columns}
        rows={p.lessons.filter((l) => l.date <= p.today)}
        rowKey={(l) => l.id}
        onOpen={(l) => !l.cancelled && p.onLesson(l.id)}
        empty={<EmptyState title={c.empty} />}
        flush
      />
    </div>
  );
}

/** Guruhning oylik davomati kompyuterda: kunma-kun belgilar (08-uslub). */
export function GroupMonthDesk(p: GroupMonthViewProps) {
  const [part, setPart] = useState<'students' | 'lessons'>('students');
  return (
    <DeskPage>
      <DeskHeader title={c.month} sub={p.groupName}>
        <PeriodSwitch period={p.period} current={p.current} onStep={p.onStep} />
      </DeskHeader>
      <DeskFilters>
        <Segmented<'students' | 'lessons'>
          label={c.month}
          value={part}
          options={[
            { value: 'students', label: t.staffGroups.students },
            { value: 'lessons', label: t.staffGroups.tabLessons },
          ]}
          onChange={setPart}
        />
      </DeskFilters>
      {part === 'students' && p.marks ? <ByStudent p={p} month={p.marks} /> : <ByLesson p={p} />}
    </DeskPage>
  );
}

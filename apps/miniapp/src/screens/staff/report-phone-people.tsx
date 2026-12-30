import { miniappMessages as t } from '@lg/i18n';
import { Avatar, BarRow, HeroCard, ListItem, Section } from '@lg/ui-tg';
import type { PhoneReport } from '../../data/report-phone.js';
import { pct } from '../../data/staff-reports.js';
import { EmptyRow } from './form-kit.js';
import { monthTitle } from './report-phone-money.js';

const c = t.staffReports.phone;
const fill = (text: string, n: number) => text.replace('{n}', String(n));

type Of<K extends PhoneReport['kind']> = Extract<PhoneReport, { kind: K }>;

export const AttendanceHero = ({ data }: { data: Of<'attendance'> }) => (
  <HeroCard
    cells={[
      { key: 'avg', value: pct(data.bp), label: c.avg },
      { key: 'absent', value: String(data.absent), label: c.absentTimes },
    ]}
  />
);

const attendanceTone = (bp: number) => (bp >= 8500 ? 'green' : bp >= 7000 ? 'amber' : 'red');

export function AttendanceRows({ data, empty }: { data: Of<'attendance'>; empty: string }) {
  return (
    <Section>
      {data.rows.length === 0 && <EmptyRow text={empty} />}
      {data.rows.map((x) => (
        <BarRow
          key={x.id}
          title={x.title}
          value={pct(x.bp)}
          percent={x.bp / 100}
          tone={attendanceTone(x.bp)}
          hint={fill(c.absentRow, x.absent)}
        />
      ))}
    </Section>
  );
}

const rate = (part: number, all: number) => (all > 0 ? Math.round((part * 10_000) / all) : 0);

export function CohortBody({ data, empty }: { data: Of<'cohort'>; empty: string }) {
  return (
    <>
      <HeroCard
        cells={[
          { key: 'rate', value: pct(rate(data.retained, data.total)), label: c.staying },
          { key: 'n', value: String(data.total), label: c.students },
        ]}
      />
      <Section title={c.cohortWhen}>
        {data.rows.length === 0 && <EmptyRow text={empty} />}
        {data.rows.map((x) => {
          const gone = x.initial - x.retained;
          const points = x.points.map((p, i) =>
            t.staffReports.cohortPoint.replace('{n}', String(i + 1)).replace('{p}', pct(p)),
          );
          return (
            <BarRow
              key={x.id}
              title={fill(c.cohortRow.replace('{m}', monthTitle(x.month)), x.initial)}
              value={fill(c.count, x.retained)}
              percent={rate(x.retained, x.initial) / 100}
              tone="green"
              hint={[gone > 0 ? fill(c.left, gone) : c.allStay, ...points].join(' · ')}
            />
          );
        })}
      </Section>
    </>
  );
}

const Tile = ({ value, label }: { value: string; label: string }) => (
  <span className="flex min-w-0 flex-col items-center rounded-[13px] bg-surface px-1 py-2">
    <span className="text-[17px] font-bold tabular-nums text-text">{value}</span>
    <span className="text-[13.5px] text-text-muted">{label}</span>
  </span>
);

type Teacher = Of<'teachers'>['rows'][number];

/** Darsi boʻlmagan ustozga «0%» yozilmaydi. */
function TeacherCard({ x }: { x: Teacher }) {
  const idle = x.attendancePercentBp === null || x.studentCount === 0;
  const grade = x.averageGradeScoreBp;
  return (
    <Section>
      <ListItem
        before={<Avatar name={x.teacherName} />}
        title={x.teacherName}
        subtitle={
          idle
            ? c.noLessons
            : c.teacherRow
                .replace('{g}', String(x.groupCount))
                .replace('{s}', String(x.studentCount))
        }
      />
      {!idle && (
        <li className="grid grid-cols-3 gap-2 px-3.5 pt-1 pb-3">
          <Tile value={pct(x.attendancePercentBp ?? 0)} label={c.attendance} />
          <Tile
            value={grade === null ? '—' : String(Math.round(grade / 10) / 10).replace('.', ',')}
            label={c.grade}
          />
          <Tile value={pct(x.retentionPercentBp)} label={c.kept} />
        </li>
      )}
    </Section>
  );
}

export function TeachersBody({ data, empty }: { data: Of<'teachers'>; empty: string }) {
  if (data.rows.length === 0) {
    return (
      <Section>
        <EmptyRow text={empty} />
      </Section>
    );
  }
  return (
    <>
      <div className="flex flex-col gap-2.5">
        {data.rows.map((x) => (
          <TeacherCard key={x.teacherId} x={x} />
        ))}
      </div>
      <p className="px-1 text-[13.5px] text-text-muted">{c.keptHint}</p>
    </>
  );
}

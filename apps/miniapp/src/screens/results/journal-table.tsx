import type { JournalResponse } from '@lg/contracts';
import { resultsMessages as t } from '@lg/i18n';
import { Section } from '@lg/ui-tg';
import {
  attendanceTone,
  decimalText,
  pctText,
  pctTone,
  testTone,
  type Tone,
} from '../../data/results-format.js';
import { EmptyRow } from '../staff/form-kit.js';

const u = t.ui;

const TEXT: Record<Tone, string> = {
  default: 'text-text-muted',
  success: 'text-success',
  warning: 'text-warning',
  danger: 'text-danger',
};

/** Davr jami: davomat, uyga vazifa, test. */
export function Totals({ totals }: { totals: JournalResponse['totals'] }) {
  const items = [
    [u.totalAttendance, totals.attendancePct],
    [u.totalHomework, totals.homeworkPct],
    [u.totalTests, totals.testPct],
  ] as const;
  return (
    <dl className="grid grid-cols-3 gap-2 rounded-[18px] bg-bg px-2 py-3.5 text-center">
      {items.map(([label, v]) => (
        <div key={label} className="flex min-w-0 flex-col-reverse">
          <dt className="text-sm text-text-muted">{label}</dt>
          <dd className="text-xl font-bold text-text tabular-nums">{pctText(v)}</dd>
        </div>
      ))}
    </dl>
  );
}

const COLUMNS = 'grid grid-cols-[minmax(0,1fr)_2.75rem_2.75rem_2.75rem] items-center gap-x-1';

/** Jadval katagi: butun foiz, rangi fayldagi chegaralar bilan bir xil. */
const Cell = ({ label, value, tone }: { label: string; value: number | null; tone: Tone }) => (
  <span className={`text-center font-bold tabular-nums ${TEXT[tone]}`}>
    <span className="sr-only">{label} </span>
    {value === null ? '—' : decimalText(Math.round(value))}
  </span>
);

interface Props {
  students: JournalResponse['students'];
  onStudent: (id: string) => void;
}

export function StudentTable({ students, onStudent }: Props) {
  return (
    <div className="flex flex-col gap-1.5">
      <div aria-hidden className={`${COLUMNS} px-3.5 text-sm text-text-muted`}>
        <span>{t.cols.student}</span>
        <span className="text-center">{u.shortAttendance}</span>
        <span className="text-center">{u.shortHomework}</span>
        <span className="text-center">{u.shortTests}</span>
      </div>
      <Section>
        {students.length === 0 && <EmptyRow text={u.empty} />}
        {students.map((s) => (
          <li key={s.id}>
            <button
              type="button"
              onClick={() => onStudent(s.id)}
              className={`${COLUMNS} min-h-14 w-full px-3.5 py-2 text-left active:bg-surface`}
            >
              <span className="font-semibold break-words text-text">{s.fullName}</span>
              <Cell
                label={u.totalAttendance}
                value={s.summary.attendancePct}
                tone={attendanceTone(s.summary.attendancePct)}
              />
              <Cell
                label={u.totalHomework}
                value={s.summary.homework.pct}
                tone={pctTone(s.summary.homework.pct)}
              />
              <Cell
                label={u.totalTests}
                value={s.summary.tests.avgPct}
                tone={testTone(s.summary.tests.avgPct)}
              />
            </button>
          </li>
        ))}
      </Section>
    </div>
  );
}

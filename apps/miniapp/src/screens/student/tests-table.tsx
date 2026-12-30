import type { MyOnlineTestItem } from '@lg/contracts';
import { miniappMessages as t } from '@lg/i18n';
import { type DeskColumn, StatusChip, TONE_COLORS, ToneIcon } from '@lg/ui-tg';
import { ClipboardCheck } from 'lucide-react';
import type { ReactNode } from 'react';
import { actionOf } from '../../data/attempt-map.js';
import { pctText, testBar } from '../../data/results-format.js';
import type { DoneTest, StudentTests } from '../../data/student-tests.js';
import { dayText, whenText } from '../../data/test-when.js';

const m = t.onlineTest;
const h = t.testsHub;
const d = t.deskPages.tests;

export interface TestRow {
  id: string;
  title: string;
  date: string;
  /** Filtr uchun: rejadagisi faqat «Hammasi»da. */
  state: 'open' | 'scheduled' | 'done';
  questions: number | null;
  percent: number | null;
  /** Bosilsa ochiladigan test; qogʻoz testda va rejadagida yoʻq. */
  open: MyOnlineTestItem | null;
  item: MyOnlineTestItem | null;
}

const online = (i: MyOnlineTestItem, state: TestRow['state']): TestRow => ({
  id: i.testId,
  title: i.title,
  date: i.date.slice(0, 10),
  state,
  questions: i.questionCount,
  percent: i.attempt?.score?.percent ?? null,
  open: state !== 'scheduled' && actionOf(i) !== 'none' ? i : null,
  item: i,
});

const doneRow = (x: DoneTest): TestRow =>
  'online' in x
    ? online(x.online, 'done')
    : {
        id: x.paper.testId,
        title: x.paper.title,
        date: x.date,
        state: 'done',
        questions: null,
        percent: x.paper.percent,
        open: null,
        item: null,
      };

/** Koʻk kartadagi test jadvalda takrorlanmaydi. */
export const testRows = (tests: StudentTests, featured: MyOnlineTestItem | undefined) => [
  ...tests.open.filter((i) => i !== featured).map((i) => online(i, 'open')),
  ...tests.scheduled.map((i) => online(i, 'scheduled')),
  ...tests.done.map(doneRow),
];

function Score({ r }: { r: TestRow }) {
  if (r.percent !== null)
    return (
      <span className="flex items-center gap-4">
        <span aria-hidden className="h-1.5 flex-1 overflow-hidden rounded-full bg-surface-alt">
          <span
            className="block h-full rounded-full"
            style={{ width: `${r.percent}%`, backgroundColor: TONE_COLORS[testBar(r.percent)] }}
          />
        </span>
        <b className="w-12 text-right tabular-nums">{pctText(r.percent)}</b>
      </span>
    );
  if (r.state !== 'done') return null;
  const sent = Boolean(r.item?.attempt);
  return <StatusChip tone={sent ? 'muted' : 'danger'}>{sent ? m.submitted : m.missed}</StatusChip>;
}

function When({ r, nowMs }: { r: TestRow; nowMs: number }) {
  if (r.state === 'open') return <StatusChip tone="muted">{d.openNow}</StatusChip>;
  if (r.state === 'scheduled' && r.item)
    return <>{h.startsAt.replace('{when}', whenText(r.item.opensAt, nowMs))}</>;
  return <>{dayText(r.date)}</>;
}

export const testColumns = (
  nowMs: number,
  action: (i: MyOnlineTestItem) => ReactNode,
): DeskColumn<TestRow>[] => [
  {
    key: 'title',
    head: d.test,
    sort: 'asc',
    cell: (r) => (
      <span className="flex items-center gap-3">
        <ToneIcon
          icon={ClipboardCheck}
          tone={r.state === 'open' ? 'violet' : r.state === 'scheduled' ? 'slate' : 'blue'}
        />
        <b>{r.title}</b>
      </span>
    ),
  },
  { key: 'date', head: d.when, sort: 'desc', cell: (r) => <When r={r} nowMs={nowMs} /> },
  {
    key: 'questions',
    head: d.questions,
    from: 'md',
    cell: (r) => (r.questions === null ? d.paper : d.count.replace('{n}', String(r.questions))),
  },
  { key: 'percent', head: d.score, sort: 'desc', cell: (r) => <Score r={r} /> },
  {
    key: 'action',
    head: '',
    align: 'right',
    cell: (r) =>
      r.state === 'open' && r.item && actionOf(r.item) !== 'result' ? action(r.item) : null,
  },
];

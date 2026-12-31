import type { MyOnlineTestItem } from '@lg/contracts';
import { miniappMessages as t } from '@lg/i18n';
import {
  DataTable,
  DeskFilters,
  DeskHeader,
  DeskPage,
  DeskStats,
  NowCard,
  Pills,
  RingTile,
  RowAction,
  useClientSort,
} from '@lg/ui-tg';
import { useState } from 'react';
import { actionOf } from '../../data/attempt-map.js';
import { pctText } from '../../data/results-format.js';
import { openFacts } from './test-facts.js';
import { testColumns, type TestRow, testRows } from './tests-table.js';
import { PaperRetry, type StudentTestsProps } from './online-tests.js';

const h = t.testsHub;
const d = t.deskPages.tests;

type Filter = 'all' | 'open' | 'done';

const handed = (i: MyOnlineTestItem) => actionOf(i) === 'result';

function Rings({ percents }: { percents: readonly number[] }) {
  const average =
    percents.length === 0
      ? null
      : Math.round(percents.reduce((a, b) => a + b, 0) / percents.length);
  const best = percents.length === 0 ? null : Math.max(...percents);
  const text = (x: number | null) => (x === null ? '—' : pctText(x));
  return (
    <>
      <RingTile percent={average} text={text(average)} tone="green" label={d.average} />
      <RingTile percent={best} text={text(best)} tone="green" label={d.best} />
    </>
  );
}

/** M-STU-06 kompyuterda: yangi test va natijalar tepada, hamma test bitta jadvalda. */
export function StudentTestsDesk({ tests, nowMs, onOpen, onRetry }: StudentTestsProps) {
  const [filter, setFilter] = useState<Filter>('all');
  const { open, scheduled, done } = tests;
  const featured = open.find((i) => !handed(i));
  const all = testRows(tests, featured);
  const percents = all.flatMap((r) => (r.percent === null ? [] : [r.percent]));
  const fresh = open.filter((i) => !handed(i)).length;
  const sub = d.sub
    .replace('{done}', String(done.length + open.length - fresh))
    .replace('{fresh}', String(fresh));
  const filtered = all.filter((r) => filter === 'all' || r.state === filter);
  const { rows, sort, onSort } = useClientSort<TestRow>(filtered, (r, key) =>
    key === 'title' ? r.title : key === 'date' ? r.date : r.percent,
  );
  const options = [
    { value: 'all' as const, label: `${h.all} ${open.length + scheduled.length + done.length}` },
    { value: 'open' as const, label: h.open.replace('{n}', String(open.length)) },
    { value: 'done' as const, label: h.done.replace('{n}', String(done.length)) },
  ];
  return (
    <DeskPage>
      <DeskHeader title={h.title} sub={sub} />
      <DeskStats>
        {featured && (
          <NowCard
            {...openFacts(featured, nowMs)}
            title={featured.title}
            onClick={() => onOpen(featured)}
          />
        )}
        <Rings percents={percents} />
      </DeskStats>
      <DeskFilters>
        <Pills label={h.filter} value={filter} onChange={setFilter} options={options} />
      </DeskFilters>
      <DataTable
        label={h.title}
        columns={testColumns(nowMs, (i) => (
          <RowAction>{openFacts(i, nowMs).action}</RowAction>
        ))}
        rows={rows}
        rowKey={(r) => r.id}
        sort={sort}
        onSort={onSort}
        onOpen={(r) => r.open && onOpen(r.open)}
        empty={<p className="py-10 text-center text-text-muted">{h.emptyFilter}</p>}
      />
      {onRetry && <PaperRetry onRetry={onRetry} />}
    </DeskPage>
  );
}

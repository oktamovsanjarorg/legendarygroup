import type { AttentionResponse } from '@lg/contracts';
import { miniappMessages as m, resultsMessages as t } from '@lg/i18n';
import {
  DataTable,
  type DeskColumn,
  DeskButton,
  DeskFilters,
  DeskHeader,
  DeskPage,
  EmptyState,
  useClientSort,
} from '@lg/ui-tg';
import { Send } from 'lucide-react';
import type { ReactNode } from 'react';
import { fill, pctText, spanLabel } from '../../data/results-format.js';
import { Who } from '../staff/payments-unpaid.js';
import type { AttentionViewProps } from './attention.js';
import { PeriodSwitch, SpanTabs } from './kit.js';

const u = t.ui;
const h = m.deskPages.lists;
type Row = AttentionResponse['rows'][number];

const valueOf = (r: Row, key: string) => {
  if (key === 'group') return r.groupName;
  return key === 'pct' ? (r.summary.attendancePct ?? -1) : r.fullName;
};

const columns = (why: (r: Row) => string): DeskColumn<Row>[] => [
  { key: 'name', head: m.deskTables.student, sort: 'asc', cell: (r) => <Who name={r.fullName} /> },
  { key: 'group', head: m.deskTables.group, sort: 'asc', wrap: true, cell: (r) => r.groupName },
  {
    key: 'why',
    head: h.why,
    from: 'sm',
    wrap: true,
    cell: (r) => <span className="text-warning">{why(r)}</span>,
    below: (r) => <span className="text-warning">{why(r)}</span>,
  },
  {
    key: 'pct',
    head: h.attendance,
    sort: 'asc',
    align: 'right',
    cell: (r) => <b className="tabular-nums">{pctText(r.summary.attendancePct)}</b>,
  },
];

/** Eʼtibor talab qiladiganlar kompyuterda: jadval, «Botga yuborish» sarlavha qatorida. */
export function AttentionDesk(
  p: AttentionViewProps & {
    shown: readonly Row[];
    pills: ReactNode;
    why: (r: Row) => string;
  },
) {
  const table = useClientSort(p.shown, valueOf);
  return (
    <DeskPage>
      <DeskHeader
        title={t.titles.attention}
        sub={`${spanLabel(p.period.span, p.period)} · ${fill(u.attentionHint, { n: p.data.rows.length })}`}
      >
        <PeriodSwitch {...p.period} />
        <DeskButton icon={Send} soft onClick={() => !p.file.busy && p.file.onSend()}>
          {u.botSoft}
        </DeskButton>
      </DeskHeader>
      <DeskFilters>
        <SpanTabs span={p.period.span} onSpan={p.period.onSpan} />
        {p.pills}
      </DeskFilters>
      <DataTable
        label={t.titles.attention}
        columns={columns(p.why)}
        rows={table.rows}
        rowKey={(r) => `${r.groupId}:${r.studentId}`}
        sort={table.sort}
        onSort={table.onSort}
        onOpen={(r) => p.onStudent(r.studentId)}
        empty={<EmptyState title={u.attentionNone} />}
      />
    </DeskPage>
  );
}

import { miniappMessages as t } from '@lg/i18n';
import {
  DeskButton,
  DeskFilters,
  DeskHeader,
  DeskPage,
  DeskStats,
  HeroCard,
  MonthSwitch,
  Segmented,
  StatTile,
} from '@lg/ui-tg';
import { Send, Star, Users, Wallet } from 'lucide-react';
import { type ReportTable, reportTitle } from '../../data/report-tables.js';
import type { ReportGroupBy, ReportView } from '../../data/staff-reports.js';
import { plain } from './debtor-row.js';
import { monthLabel } from './month-head.js';
import { ReportTableView } from './report-table.js';
import type { ReportDetailProps } from './reports.js';
import { RevenueScopeBar } from './revenue-scope.js';

const c = t.staffReports;
const d = t.deskPages.report;

const text = (v: bigint | string) => (typeof v === 'bigint' ? plain(v) : v);

/** Tushum: nechta kesimdan tushum bor va eng kattasi. */
function highlights(table: ReportTable, by: ReportGroupBy) {
  const sums = table.rows.map((x) => ({
    name: String(x.cells['name']),
    sum: BigInt(x.cells['sum'] ?? 0),
  }));
  const earning = sums.filter((x) => x.sum > 0n);
  const top = earning.reduce<(typeof sums)[number] | null>(
    (best, x) => (!best || x.sum > best.sum ? x : best),
    null,
  );
  return { count: earning.length, top: by === 'month' ? null : top?.name, label: d.withRevenue };
}

function Stats({ p }: { p: ReportDetailProps }) {
  const { kpi, table } = p.view;
  if (kpi.length === 0) return null;
  const by = (p.groupBy ?? 'group') as keyof typeof d.withRevenue;
  const revenue = p.type === 'revenue' && table ? highlights(table, by) : null;
  return (
    <DeskStats>
      <HeroCard
        cells={kpi.slice(0, 2).map((k) => ({ key: k.label, value: text(k.value), label: k.label }))}
      />
      {kpi.slice(2).map((k) => (
        <StatTile key={k.label} icon={Wallet} tone="teal" value={text(k.value)} label={k.label} />
      ))}
      {revenue && revenue.count > 0 && (
        <StatTile
          icon={Users}
          tone="violet"
          value={String(revenue.count)}
          label={revenue.label[by]}
        />
      )}
      {revenue?.top && <StatTile icon={Star} tone="amber" value={revenue.top} label={d.top} text />}
    </DeskStats>
  );
}

function Filters({ p }: { p: ReportDetailProps }) {
  const today = p.scope?.value.today;
  return (
    <DeskFilters>
      {p.groups.length > 1 && p.groupBy && (
        <div className="w-full max-w-lg shrink-0">
          <Segmented<ReportGroupBy>
            label={c.groupBy}
            value={p.groupBy}
            options={p.groups.map((g) => ({ value: g, label: c.by[g] }))}
            onChange={p.onGroupBy}
          />
        </div>
      )}
      {p.scope && (
        <div className="min-w-0 [&>*]:flex-wrap">
          <RevenueScopeBar {...p.scope} />
        </div>
      )}
      <div className="ml-auto">
        {today ? null : p.period ? (
          <MonthSwitch
            label={monthLabel(p.period.value, p.period.current)}
            prevLabel={t.staffKit.prevMonth}
            nextLabel={t.staffKit.nextMonth}
            nextDisabled={p.period.value >= p.period.current}
            onStep={p.period.onStep}
          />
        ) : (
          <p className="text-sm text-text-muted">{p.type === 'revenue' ? c.yearHint : c.asOfNow}</p>
        )}
      </div>
    </DeskFilters>
  );
}

/** MS-29a kompyuterda: fayl tugmasi sarlavhada, filtrlar bir qatorda, sonlar jadvalda. */
export function ReportDeskView(p: ReportDetailProps & { view: ReportView }) {
  const title = reportTitle(p.type);
  return (
    <DeskPage>
      <DeskHeader title={title}>
        <DeskButton icon={Send} onClick={() => !p.file.busy && p.file.onSend()}>
          {d.send}
        </DeskButton>
      </DeskHeader>
      <Stats p={p} />
      <Filters p={p} />
      {p.view.table && (
        <ReportTableView
          key={`${p.type}:${p.groupBy}`}
          label={title}
          table={p.view.table}
          onStudent={p.onStudent}
        />
      )}
    </DeskPage>
  );
}

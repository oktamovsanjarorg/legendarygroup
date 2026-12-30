import { formatMoney, formatPeriod, miniappMessages as t } from '@lg/i18n';
import {
  DeskChip,
  DeskFilters,
  DeskHeader,
  DeskPage,
  DeskStats,
  SectionTitle,
  StatTile,
} from '@lg/ui-tg';
import { Target, UserMinus } from 'lucide-react';
import { useState } from 'react';
import type { ReportTable } from '../../data/report-tables.js';
import { churnReasons, type Forecasts } from '../../data/staff-forecasts.js';
import { ReportTableView } from './report-table.js';

const c = t.staffForecasts;
const d = t.deskPages.report;

const revenueRows = (x: NonNullable<Forecasts['revenue']>): ReportTable => ({
  columns: [
    { key: 'name', head: d.month, kind: 'period' },
    { key: 'count', head: d.enrollments, kind: 'int', from: 'sm' },
    { key: 'rate', head: d.collection, kind: 'bp', from: 'md' },
    { key: 'range', head: d.range, kind: 'text', from: 'lg' },
    { key: 'sum', head: d.expected, kind: 'money' },
  ],
  rows: x.items.map((i) => ({
    id: i.month,
    cells: {
      name: i.month,
      count: i.activeEnrollmentsCount,
      rate: i.historicalCollectionRateBp,
      range: [i.lowerBound, i.upperBound]
        .map((v) => formatMoney(BigInt(v), { withCurrency: false }))
        .join(' – '),
      sum: BigInt(i.expected),
    },
  })),
});

const churnRows = (items: Forecasts['churn']['items']): ReportTable => ({
  columns: [
    { key: 'name', head: d.student, kind: 'text' },
    { key: 'group', head: d.group, kind: 'text', from: 'sm' },
    { key: 'why', head: d.reason, kind: 'text', from: 'md' },
    { key: 'score', head: d.score, kind: 'int' },
  ],
  sort: { key: 'score', dir: 'desc' },
  rows: items.map((i) => ({
    id: i.studentId,
    studentId: i.studentId,
    cells: {
      name: i.studentName,
      group: i.groupName || null,
      why: churnReasons(i.factors) || null,
      score: i.churnScore,
    },
  })),
});

const occupancyRows = (x: Forecasts['occupancy']): ReportTable => ({
  columns: [
    { key: 'name', head: d.group, kind: 'text' },
    { key: 'now', head: d.students, kind: 'int' },
    { key: 'seats', head: d.seats, kind: 'int', from: 'md' },
    { key: 'risk', head: d.atRisk, kind: 'int', from: 'sm' },
    { key: 'rate', head: d.filled, kind: 'bp' },
  ],
  rows: x.items.map((g) => ({
    id: g.groupId,
    cells: {
      name: g.groupName,
      now: g.currentActive,
      seats: g.capacity,
      risk: g.projectedChurn,
      rate: g.occupancyRateBp,
    },
  })),
});

function Backtest({ b }: { b: NonNullable<Forecasts['backtest']> }) {
  return (
    <>
      <SectionTitle>{`${c.backtest}: ${formatPeriod(b.period)}`}</SectionTitle>
      <DeskStats>
        <StatTile
          icon={Target}
          tone="teal"
          text
          value={c.backtestRow
            .replace('{a}', formatMoney(BigInt(b.predictedRevenue)))
            .replace('{b}', formatMoney(BigInt(b.actualRevenue)))
            .replace('{p}', String(b.errorPercentage).replace('.', ','))}
          label={t.staffForecasts.revenue}
        />
        <StatTile
          icon={UserMinus}
          tone="amber"
          text
          value={c.churnRow
            .replace('{a}', String(b.predictedChurnCount))
            .replace('{b}', String(b.actualChurnCount))}
          label={c.risk}
        />
      </DeskStats>
    </>
  );
}

function Churn({ data, onStudent }: { data: Forecasts['churn']; onStudent: (id: string) => void }) {
  const [all, setAll] = useState(false);
  const count = c.riskCount
    .replace('{n}', String(data.atRiskCount))
    .replace('{m}', String(data.totalStudents));
  return (
    <>
      <SectionTitle>{`${c.risk}: ${count}`}</SectionTitle>
      <DeskFilters>
        <DeskChip tone="danger" on={!all} onClick={() => setAll(false)}>
          {c.onlyRisk}
        </DeskChip>
        <DeskChip tone="muted" on={all} onClick={() => setAll(true)}>
          {c.all}
        </DeskChip>
      </DeskFilters>
      <ReportTableView
        label={c.risk}
        table={churnRows(all ? data.items : data.items.filter((i) => i.isAtRisk))}
        emptyText={c.riskEmpty}
        onStudent={onStudent}
      />
    </>
  );
}

/** MS-30 kompyuterda: hisobotlar bilan bir xil jadvallar. */
export function ForecastsDeskView(p: { data: Forecasts; onStudent: (id: string) => void }) {
  const { revenue, backtest, churn, occupancy } = p.data;
  return (
    <DeskPage>
      <DeskHeader title={c.title} sub={c.hint} />
      {revenue && (
        <>
          <SectionTitle>{c.revenue}</SectionTitle>
          <ReportTableView label={c.revenue} table={revenueRows(revenue)} onStudent={p.onStudent} />
        </>
      )}
      {backtest && <Backtest b={backtest} />}
      <Churn data={churn} onStudent={p.onStudent} />
      <SectionTitle>{c.occupancy}</SectionTitle>
      <ReportTableView
        label={c.occupancy}
        table={occupancyRows(occupancy)}
        onStudent={p.onStudent}
      />
    </DeskPage>
  );
}

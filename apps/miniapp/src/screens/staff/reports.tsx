import type { ReportType } from '@lg/contracts';
import { miniappMessages as t, reportMessages as r } from '@lg/i18n';
import { KpiTile, ListItem, MoneyText, Section, Segmented } from '@lg/ui-tg';
import type { ReportGroupBy, ReportView } from '../../data/staff-reports.js';
import { type FileProps, FileMenu } from '../results/kit.js';
import { EmptyRow, Screen } from './form-kit.js';
import { PeriodBar } from './kit.js';
import { RevenueScopeBar, type RevenueScopeProps } from './revenue-scope.js';

const c = t.staffReports;

const Value = ({ value }: { value: bigint | string }) =>
  typeof value === 'bigint' ? <MoneyText amount={value} /> : <span>{value}</span>;

/** MS-29 Hisobotlar ro'yxati (T-158); oxirida — Prognozlar (T-572). */
export function ReportsMenuView(p: {
  types: readonly ReportType[];
  onOpen: (type: ReportType) => void;
  onForecasts: () => void;
}) {
  return (
    <Screen title={c.title}>
      <Section>
        {p.types.map((x) => (
          <ListItem
            key={x}
            title={r.titles[x]}
            subtitle={c.hints[x]}
            chevron
            onClick={() => p.onOpen(x)}
          />
        ))}
        <ListItem
          title={t.staffForecasts.title}
          subtitle={t.staffForecasts.hint}
          chevron
          onClick={p.onForecasts}
        />
      </Section>
    </Screen>
  );
}

export interface ReportDetailProps {
  type: ReportType;
  view: ReportView;
  groups: readonly ReportGroupBy[];
  groupBy: ReportGroupBy | null;
  onGroupBy: (g: ReportGroupBy) => void;
  /** `null` — davr tanlanmaydi (bugungi holat yoki 12 oy). */
  period: { value: string; current: string; onStep: (s: -1 | 1) => void } | null;
  /** T-215: PDF / Excel yuklab olish va botga kartochka («Natijalar» bilan bir xil). */
  file: FileProps;
  onStudent: (id: string) => void;
  /** T-521: joy, fan, ustoz, «Bugun» — faqat tushumda. */
  scope?: RevenueScopeProps;
}

function Filters(p: ReportDetailProps) {
  const label = p.type === 'revenue' ? c.yearHint : c.asOfNow;
  return (
    <>
      {p.groups.length > 1 && p.groupBy && (
        <Segmented<ReportGroupBy>
          label={c.groupBy}
          value={p.groupBy}
          options={p.groups.map((g) => ({ value: g, label: c.by[g] }))}
          onChange={p.onGroupBy}
        />
      )}
      {p.scope && <RevenueScopeBar {...p.scope} />}
      {p.scope?.value.today ? null : p.period ? (
        <PeriodBar period={p.period.value} current={p.period.current} onStep={p.period.onStep} />
      ) : (
        <p className="px-1 text-sm text-text-muted">{label}</p>
      )}
    </>
  );
}

/** MS-29a Bitta hisobot: filtr → xulosa → qatorlar; fayl — yuklab olish yoki botga. */
export function ReportDetailView(p: ReportDetailProps) {
  return (
    <Screen title={r.titles[p.type]}>
      <Filters {...p} />
      {p.view.kpi.length > 0 && (
        <div className="grid grid-cols-2 gap-2">
          {p.view.kpi.map((k) => (
            <KpiTile key={k.label} label={k.label} value={<Value value={k.value} />} />
          ))}
        </div>
      )}
      <Section>
        {p.view.rows.length === 0 && <EmptyRow text={r.empty} />}
        {p.view.rows.map((x) => {
          const { studentId } = x;
          return (
            <ListItem
              key={x.id}
              title={x.title}
              subtitle={x.subtitle}
              after={<Value value={x.value} />}
              onClick={studentId ? () => p.onStudent(studentId) : undefined}
            />
          );
        })}
      </Section>
      <FileMenu {...p.file} />
    </Screen>
  );
}

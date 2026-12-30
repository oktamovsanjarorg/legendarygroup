import { miniappMessages as t, reportMessages as r } from '@lg/i18n';
import { KpiTile, MoneyText, SectionTitle, Segmented } from '@lg/ui-tg';
import type { PhoneReport, TrendMonth } from '../../data/report-phone.js';
import type { ReportGroupBy } from '../../data/staff-reports.js';
import { SendFile } from '../results/kit.js';
import { Screen } from './form-kit.js';
import { PeriodSwitch } from './month-head.js';
import { LeadsBody, RevenueHero, RevenueRows } from './report-phone-money.js';
import { AttendanceHero, AttendanceRows, CohortBody, TeachersBody } from './report-phone-people.js';
import type { ReportDetailProps } from './reports.js';
import { RevenueScopeBar } from './revenue-scope.js';

const c = t.staffReports;

function GroupTabs(p: ReportDetailProps) {
  if (p.groups.length < 2 || !p.groupBy) return null;
  return (
    <Segmented<ReportGroupBy>
      label={c.groupBy}
      value={p.groupBy}
      options={p.groups.map((g) => ({ value: g, label: c.by[g] }))}
      onChange={p.onGroupBy}
    />
  );
}

/** Egasining oʻz guruhlari va boshqa ustozlar alohida (ustoz kesimida). */
function OwnSplit({ p }: { p: ReportDetailProps }) {
  const own = p.view.kpi.filter((k) => k.label === c.ownGroups || k.label === c.otherTeachers);
  if (own.length === 0) return null;
  return (
    <div className="grid grid-cols-2 gap-2">
      {own.map((k) => (
        <KpiTile key={k.label} label={k.label} value={<MoneyText amount={BigInt(k.value)} />} />
      ))}
    </div>
  );
}

function Body({ p, data }: { p: ReportDetailProps; data: PhoneReport }) {
  if (data.kind === 'leads') return <LeadsBody data={data} empty={r.empty} />;
  if (data.kind === 'cohort') return <CohortBody data={data} empty={r.empty} />;
  if (data.kind === 'teachers') return <TeachersBody data={data} empty={r.empty} />;
  if (data.kind === 'attendance') {
    return (
      <>
        {data.rows.length > 0 && <AttendanceHero data={data} />}
        <GroupTabs {...p} />
        <AttendanceRows data={data} empty={r.empty} />
      </>
    );
  }
  return (
    <>
      <RevenueHero data={data} today={p.scope?.value.today ?? false} trend={p.trend} />
      <div className="flex flex-col gap-2">
        <SectionTitle>{c.phone.what}</SectionTitle>
        <GroupTabs {...p} />
        {p.scope && <RevenueScopeBar {...p.scope} />}
      </div>
      <OwnSplit p={p} />
      <RevenueRows data={data} empty={r.empty} />
    </>
  );
}

/** Telefondagi hisobot ichi (T-602): asosiy son tepada, taqsimoti chiziq bilan. */
export function ReportPhone(p: ReportDetailProps & { trend?: readonly TrendMonth[] | undefined }) {
  const hidePeriod = p.scope?.value.today || !p.period;
  return (
    <Screen
      title={r.titles[p.type]}
      subtitle={p.type === 'cohort' ? c.phone.cohortSub : undefined}
      action={
        hidePeriod || !p.period ? undefined : (
          <PeriodSwitch
            period={p.period.value}
            current={p.period.current}
            onStep={p.period.onStep}
          />
        )
      }
    >
      {p.view.phone && <Body p={p} data={p.view.phone} />}
      <SendFile {...p.file} />
    </Screen>
  );
}

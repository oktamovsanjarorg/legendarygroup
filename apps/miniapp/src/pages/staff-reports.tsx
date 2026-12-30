import { REPORT_TYPES, type ReportType } from '@lg/contracts';
import { ForbiddenState, useWide } from '@lg/ui-tg';
import { Navigate, useNavigate, useParams, useRouterState } from '@tanstack/react-router';
import { useState } from 'react';
import { useClock } from '../data/deps.js';
import { QueryView } from '../data/query-view.js';
import { useRevenueTrend } from '../data/report-phone.js';
import { shiftPeriod } from '../data/staff-finance.js';
import { knownLabels } from '../data/staff-groups.js';
import { useGroups } from '../data/staff-org.js';
import {
  ALL_REVENUE,
  hasPeriod,
  REPORT_GROUPS,
  reportFilter,
  type ReportGroupBy,
  reportTypesFor,
  useReport,
  useReportFile,
  withRevenueScope,
} from '../data/staff-reports.js';
import { useForecasts } from '../data/staff-forecasts.js';
import { ForecastsView } from '../screens/staff/forecasts.js';
import { ReportDetailView, ReportsMenuView } from '../screens/staff/reports.js';
import { useMe } from '../session/session.js';
import { useFileActions } from './file-actions.js';

const PHONE_REVENUE_GROUPS: readonly ReportGroupBy[] = ['group', 'teacher', 'subject', 'place'];

/** Kartochkadan orqaga — shu hisobotga. */
function useOpenStudent() {
  const navigate = useNavigate();
  return (id: string) => void navigate({ to: '/staff/student/$id', params: { id } });
}

/** MS-29 Hisobotlar (T-158). */
export function StaffReportsPage() {
  const navigate = useNavigate();
  const { permissions } = useMe();
  const path = useRouterState({ select: (s) => s.location.pathname });
  return (
    <ReportsMenuView
      current={[...REPORT_TYPES, 'forecasts' as const].find((x) => path.endsWith(`/${x}`))}
      types={reportTypesFor(permissions)}
      money={permissions.includes('finance.view')}
      onOpen={(type) => void navigate({ to: '/staff/reports/$type', params: { type } })}
      onForecasts={() => void navigate({ to: '/staff/forecasts' })}
    />
  );
}

/** Tushum filtrlari variantlari — guruhlardagi joy, fan va asosiy ustozlar. */
function useScopeOptions(enabled: boolean) {
  const groups = useGroups('all', enabled).data ?? [];
  const teachers = new Map(
    groups.flatMap((g) => (g.mainTeacher ? [[g.mainTeacher.id, g.mainTeacher.fullName]] : [])),
  );
  return {
    places: knownLabels(groups, 'place'),
    subjects: knownLabels(groups, 'subject'),
    teachers: [...teachers].map(([id, name]) => ({ id, name })),
  };
}

function Report({ type }: { type: ReportType }) {
  const toStudent = useOpenStudent();
  const desk = useWide();
  const today = useClock().today();
  const current = today.slice(0, 7);
  const isRevenue = type === 'revenue';
  const [scope, setScope] = useState(ALL_REVENUE);
  const options = useScopeOptions(isRevenue);
  // Telefonda oylar — ustunlarda, shuning uchun «Oy» kesimi yoʻq (T-602).
  const groups = desk || !isRevenue ? (REPORT_GROUPS[type] ?? []) : PHONE_REVENUE_GROUPS;
  const [period, setPeriod] = useState(current);
  const [picked, setGroupBy] = useState<ReportGroupBy | null>(groups[0] ?? null);
  const groupBy = picked && groups.includes(picked) ? picked : (groups[0] ?? null);
  const trend = useRevenueTrend(isRevenue && !desk, period, scope).data;
  const base = reportFilter(type, groupBy, { period, current });
  const filter = isRevenue ? withRevenueScope(base, scope, today) : base;
  const file = useFileActions(useReportFile(type, filter));
  return (
    <>
      {file.notice}
      <QueryView query={useReport(type, filter)}>
        {(view) => (
          <ReportDetailView
            desk={desk}
            trend={trend}
            type={type}
            view={view}
            groups={groups}
            groupBy={groupBy}
            onGroupBy={setGroupBy}
            period={
              hasPeriod(type, groupBy)
                ? { value: period, current, onStep: (s) => setPeriod((x) => shiftPeriod(x, s)) }
                : null
            }
            file={file.props}
            onStudent={toStudent}
            scope={isRevenue ? { ...options, value: scope, onChange: setScope } : undefined}
          />
        )}
      </QueryView>
    </>
  );
}

export function StaffReportPage() {
  const params = useParams({ from: '/staff/reports/$type' });
  const navigate = useNavigate();
  const type = REPORT_TYPES.find((x) => x === params.type);
  if (!type) return <ForbiddenState onHome={() => void navigate({ to: '/staff/reports' })} />;
  // «Qarzdorlik» — «Qarzdorlar»ning oʻzi (T-602); eski havolalar ham shu yerga.
  if (type === 'debt-aging') return <Navigate to="/staff/debtors" replace />;
  return <Report key={type} type={type} />;
}

/** MS-30 Prognozlar (T-159). */
export function StaffForecastsPage() {
  const { permissions } = useMe();
  const toStudent = useOpenStudent();
  const desk = useWide();
  return (
    <QueryView query={useForecasts(permissions.includes('finance.view'))}>
      {(data) => <ForecastsView desk={desk} data={data} onStudent={toStudent} />}
    </QueryView>
  );
}

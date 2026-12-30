import type { ReportType } from '@lg/contracts';
import { miniappMessages as t, reportMessages as r } from '@lg/i18n';
import {
  type IconTone,
  KpiTile,
  ListItem,
  MoneyText,
  Section,
  Segmented,
  ToneIcon,
} from '@lg/ui-tg';
import {
  CircleAlert,
  GraduationCap,
  type LucideIcon,
  TrendingUp,
  UserCheck,
  UserRoundSearch,
  Users,
  Wallet,
} from 'lucide-react';
import type { ReportGroupBy, ReportView } from '../../data/staff-reports.js';
import { type FileProps, FileMenu } from '../results/kit.js';
import { EmptyRow, Pair, Screen } from './form-kit.js';
import { PeriodBar } from './kit.js';
import { ReportDeskView } from './report-desk.js';
import { RevenueScopeBar, type RevenueScopeProps } from './revenue-scope.js';

const c = t.staffReports;

const Value = ({ value }: { value: bigint | string }) =>
  typeof value === 'bigint' ? <MoneyText amount={value} /> : <span>{value}</span>;

type MenuKey = ReportType | 'forecasts';
const LOOK: Record<MenuKey, { icon: LucideIcon; tone: IconTone }> = {
  revenue: { icon: Wallet, tone: 'green' },
  'debt-aging': { icon: CircleAlert, tone: 'red' },
  attendance: { icon: UserCheck, tone: 'blue' },
  cohort: { icon: Users, tone: 'indigo' },
  'teacher-performance': { icon: GraduationCap, tone: 'violet' },
  leads: { icon: UserRoundSearch, tone: 'rose' },
  forecasts: { icon: TrendingUp, tone: 'teal' },
};
/** Koʻp ochiladigan uchtasi birinchi. */
const GROUPS = {
  daily: ['revenue', 'debt-aging', 'attendance'],
  rare: ['cohort', 'teacher-performance', 'leads', 'forecasts'],
} as const satisfies Record<string, readonly MenuKey[]>;

/** MS-29 Hisobotlar ro'yxati (T-158, T-561): Prognozlar ham shu yerda. */
export function ReportsMenuView(p: {
  types: readonly ReportType[];
  /** Tushum prognozi — faqat `finance.view` bilan. */
  money: boolean;
  /** Kompyuterda yonida ochiq turgani. */
  current?: ReportType | 'forecasts' | undefined;
  onOpen: (type: ReportType) => void;
  onForecasts: () => void;
}) {
  const row = (x: MenuKey) => {
    const isForecast = x === 'forecasts';
    if (!isForecast && !p.types.includes(x)) return [];
    return (
      <ListItem
        key={x}
        before={<ToneIcon {...LOOK[x]} />}
        title={isForecast ? t.staffForecasts.title : r.titles[x]}
        subtitle={isForecast && !p.money ? c.hints.forecastsNoMoney : c.hints[x]}
        chevron
        selected={x === p.current}
        onClick={() => (isForecast ? p.onForecasts() : p.onOpen(x))}
      />
    );
  };
  return (
    <Screen title={c.title}>
      <Pair
        left={<Section>{GROUPS.daily.flatMap(row)}</Section>}
        right={<Section>{GROUPS.rare.flatMap(row)}</Section>}
      />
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
  /** Kompyuterda — ustunli jadval. */
  desk?: boolean;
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
  return p.desk ? <ReportDeskView {...p} /> : <ReportList {...p} />;
}

function ReportList(p: ReportDetailProps) {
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

import type { ReportType } from '@lg/contracts';
import { miniappMessages as t, reportMessages as r } from '@lg/i18n';
import { type IconTone, ListItem, Section, ToneIcon } from '@lg/ui-tg';
import {
  CircleAlert,
  GraduationCap,
  type LucideIcon,
  UserCheck,
  UserRoundSearch,
  Users,
  Wallet,
} from 'lucide-react';
import type { TrendMonth } from '../../data/report-phone.js';
import type { ReportGroupBy, ReportView } from '../../data/staff-reports.js';
import type { FileProps } from '../results/kit.js';
import { Pair, Screen } from './form-kit.js';
import { ReportDeskView } from './report-desk.js';
import { ReportPhone } from './report-phone.js';
import type { RevenueScopeProps } from './revenue-scope.js';

const c = t.staffReports;

const LOOK: Record<ReportType, { icon: LucideIcon; tone: IconTone }> = {
  revenue: { icon: Wallet, tone: 'green' },
  'debt-aging': { icon: CircleAlert, tone: 'red' },
  attendance: { icon: UserCheck, tone: 'blue' },
  cohort: { icon: Users, tone: 'indigo' },
  'teacher-performance': { icon: GraduationCap, tone: 'violet' },
  leads: { icon: UserRoundSearch, tone: 'rose' },
};
/** Koʻp ochiladigan uchtasi birinchi. */
const GROUPS = {
  daily: ['revenue', 'debt-aging', 'attendance'],
  rare: ['cohort', 'teacher-performance', 'leads'],
} as const satisfies Record<string, readonly ReportType[]>;

/** MS-29 Hisobotlar ro'yxati (T-158, T-561). */
export function ReportsMenuView(p: {
  types: readonly ReportType[];
  /** Kompyuterda yonida ochiq turgani. */
  current?: ReportType | undefined;
  onOpen: (type: ReportType) => void;
}) {
  const row = (x: ReportType) => {
    if (!p.types.includes(x)) return [];
    return (
      <ListItem
        key={x}
        before={<ToneIcon {...LOOK[x]} />}
        title={r.titles[x]}
        subtitle={c.hints[x]}
        chevron
        selected={x === p.current}
        onClick={() => p.onOpen(x)}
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
  /** Telefonda tushum: tanlangan oy va oldingi ikkitasi. */
  trend?: readonly TrendMonth[] | undefined;
}

/** MS-29a Bitta hisobot: filtr → xulosa → qatorlar; fayl — botga. */
export function ReportDetailView(p: ReportDetailProps) {
  return p.desk ? <ReportDeskView {...p} /> : <ReportPhone {...p} />;
}

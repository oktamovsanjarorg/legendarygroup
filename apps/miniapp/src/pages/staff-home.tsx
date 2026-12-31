import { miniappMessages as t } from '@lg/i18n';
import { DayStrip, type QuickAction } from '@lg/ui-tg';
import { useNavigate } from '@tanstack/react-router';
import { useState } from 'react';
import { useClock } from '../data/deps.js';
import { useHomeDay } from '../data/home-lessons.js';
import { QueryView } from '../data/query-view.js';
import { useHomeCounts } from '../data/staff-home-counts.js';
import type { StaffMenuKey } from '../data/staff-menu.js';
import { nothingWaits, staffTodos } from '../data/staff-todo.js';
import { useStaffKpi } from '../data/staff.js';
import { type KpiTarget, StaffDashboardView, type StaffKpi } from '../screens/staff/dashboard.js';
import { HomeLessons } from '../screens/staff/home-lessons.js';
import { STAFF_ICONS, toneOf } from '../screens/staff/menu-icons.js';
import { useMe } from '../session/session.js';
import { HomeIntake } from './home-intake.js';
import { HomeResults } from './home-results.js';
import { HomeRevenue } from './home-revenue.js';

type Can = (permission: string) => boolean;

/**
 * Bosh sahifadagi tezkor amallar: har kuni ishlatiladigani, ruxsatga qarab (Q-113, T-530). Chek
 * navbati va so'rovlar — ish kelganda «Eʼtibor kerak»da.
 */
const QUICK: readonly { key: StaffMenuKey; permission: string; to: string }[] = [
  { key: 'pay', permission: 'payment.create', to: '/staff/pay' },
  { key: 'attendance', permission: 'attendance.edit_past', to: '/staff/attendance' },
  { key: 'debtors', permission: 'payment.review', to: '/staff/debtors' },
  { key: 'newStudent', permission: 'student.manage', to: '/staff/new' },
];

/** Bugungi tushumni koʻrish: pulga oid ruxsatlardan biri. */
const MONEY = ['payment.review', 'billing.view', 'finance.view'] as const;

/** Koʻk karta → sahifa; ruxsati yoʻq xodimda katak bosilmaydi. */
const KPI_ROUTES: Record<KpiTarget, { permission: string; to: string }> = {
  payments: { permission: 'payment.review', to: '/staff/payments' },
  attendance: { permission: 'attendance.edit_past', to: '/staff/attendance' },
};

function useGo(can: Can) {
  const navigate = useNavigate();
  const kpi = (target: KpiTarget) => {
    const { permission, to } = KPI_ROUTES[target];
    return can(permission) ? { [target]: () => void navigate({ to }) } : {};
  };
  const actions: QuickAction[] = QUICK.filter((q) => can(q.permission)).map((q) => ({
    key: q.key,
    label: t.staffMore.items[q.key],
    icon: STAFF_ICONS[q.key],
    tone: toneOf(q.key),
    onClick: () => void navigate({ to: q.to }),
  }));
  return { navigate, actions, onOpen: { ...kpi('payments'), ...kpi('attendance') } };
}

function Home({ k, can }: { k: StaffKpi; can: Can }) {
  const today = useClock().today();
  const [picked, setPicked] = useState<string | null>(null);
  const date = picked ?? today;
  const day = useHomeDay(date, can);
  const { counts, ready } = useHomeCounts(today, can, k.approvals);
  const { navigate, actions, onOpen } = useGo(can);
  const todos = staffTodos(k, can, counts, day?.complete);
  return (
    <StaffDashboardView
      k={k}
      today={today}
      money={MONEY.some(can)}
      week={day && <DayStrip days={day.days} selected={date} today={today} onSelect={setPicked} />}
      lessons={
        day && (
          <HomeLessons
            date={date}
            today={today}
            lessons={day.lessons}
            failed={day.failed}
            onRetry={day.retry}
            onMark={(id) => void navigate({ to: '/staff/lessons/$id/attendance', params: { id } })}
            onOpen={(id) => void navigate({ to: '/staff/lessons/$id', params: { id } })}
            onSchedule={
              can('lesson.manage') ? () => void navigate({ to: '/staff/calendar' }) : undefined
            }
          />
        )
      }
      todos={todos}
      allDone={ready && nothingWaits(k, todos, counts)}
      onTodo={(i) => void navigate({ to: i.to, params: i.params })}
      actions={actions}
      results={<HomeResults />}
      intake={<HomeIntake />}
      revenue={<HomeRevenue />}
      onOpen={onOpen}
    />
  );
}

/** MS-01 xodim bosh sahifasi (T-120, T-551): kun, pul va davomat, darslar, ishlar, tahlil. */
export function StaffDashboardPage() {
  const me = useMe();
  const can: Can = (p) => me.permissions.includes(p);
  const query = useStaffKpi(can('approval.decide'));
  return <QueryView query={query}>{(k) => <Home k={k} can={can} />}</QueryView>;
}

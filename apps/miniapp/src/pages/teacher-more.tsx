import { formatPeriod, miniappMessages as t } from '@lg/i18n';
import { useNavigate, useParams } from '@tanstack/react-router';
import { useChatWaiting } from '../data/chat.js';
import { useOwnPayroll, useOwnPayrollDetail } from '../data/payroll.js';
import { QueryView } from '../data/query-view.js';
import { useOwnRevenue } from '../data/revenue-split.js';
import { TeacherMoreView, type TeacherMoreKey } from '../screens/teacher/more.js';
import { PayrollDetailView, PayrollView } from '../screens/teacher/payroll.js';
import { useMe } from '../session/session.js';

const ITEMS: Readonly<
  Record<TeacherMoreKey, { permission: string | null; to: string; params?: Record<string, string> }>
> = {
  chat: { permission: 'chat.handle_own', to: '/staff/chat' },
  announce: {
    permission: 'announcement.send',
    to: '/pick/$action',
    params: { action: 'announce' },
  },
  schedule: { permission: 'group.view', to: '/schedule' },
  results: { permission: 'group.view', to: '/results/overview' },
  payroll: { permission: 'payroll.view_own', to: '/payroll' },
  settings: { permission: null, to: '/settings' },
};

/** MT-11 Yana (T-557): son va oylik kelguncha band izohsiz turadi — menyu hech narsani kutmaydi. */
export function TeacherMorePage() {
  const me = useMe();
  const navigate = useNavigate();
  const can = (p: string | null) => p === null || me.permissions.includes(p);
  const chat = useChatWaiting(can('chat.handle_own')).data ?? 0;
  const months = useOwnPayroll(can('payroll.view_own')).data;
  return (
    <TeacherMoreView
      who={`${me.fullName} · ${t.roles[me.activeRole]}`}
      items={(Object.keys(ITEMS) as TeacherMoreKey[]).filter((k) => can(ITEMS[k].permission))}
      chat={chat}
      payroll={months && (months[0] ?? null)}
      onOpen={(key) => void navigate({ to: ITEMS[key].to, params: ITEMS[key].params })}
    />
  );
}

/** MT-18 Oyligim (T-402, FR-SAL-4): oylar va oʻz guruhlari tushumi. */
export function TeacherPayrollListPage() {
  const navigate = useNavigate();
  const revenue = useOwnRevenue().data;
  return (
    <QueryView query={useOwnPayroll()}>
      {(months) => (
        <PayrollView
          months={months}
          revenue={
            revenue && {
              title: t.payroll.revenue.replace('{m}', formatPeriod(revenue.period)),
              rows: revenue.rows,
            }
          }
          onOpen={(m) => void navigate({ to: '/payroll/$id', params: { id: m.id } })}
        />
      )}
    </QueryView>
  );
}

export function TeacherPayrollPage() {
  const { id } = useParams({ from: '/payroll/$id' });
  const query = useOwnPayrollDetail(id);
  return <QueryView query={query}>{(d) => <PayrollDetailView d={d} />}</QueryView>;
}

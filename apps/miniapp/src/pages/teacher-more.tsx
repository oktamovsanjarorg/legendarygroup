import { capitalize, miniappMessages as t, monthName } from '@lg/i18n';
import { useNavigate, useParams } from '@tanstack/react-router';
import { useChatWaiting } from '../data/chat.js';
import { useOwnPayroll, useOwnPayrollDetail } from '../data/payroll.js';
import { QueryView } from '../data/query-view.js';
import { useOwnRevenue } from '../data/revenue-split.js';
import { TeacherMoreView, type TeacherMoreKey } from '../screens/teacher/more.js';
import { PayrollView } from '../screens/teacher/payroll.js';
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
  archive: { permission: 'grade.write', to: '/staff/archive' },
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

/** MT-18 Oyligim (T-402, FR-SAL-4): oxirgi oy, oʻz guruhlari tushumi, oldingi oylar. */
function OwnPayroll({ openId }: { openId?: string }) {
  const navigate = useNavigate();
  const revenue = useOwnRevenue().data;
  const query = useOwnPayroll();
  const last = useOwnPayrollDetail(query.data?.[0]?.id).data;
  const detail = useOwnPayrollDetail(openId).data;
  const title = query.data?.find((m) => m.id === openId)?.title;
  return (
    <QueryView query={query}>
      {(months) => (
        <PayrollView
          months={months}
          rate={last?.percent.rate}
          {...(revenue && {
            revenue: {
              title: t.payroll.revenue.replace('{m}', monthName(revenue.period)),
              rows: revenue.rows,
            },
          })}
          {...(openId && {
            opened: {
              title: capitalize(title ?? t.teacherMore.payroll),
              detail,
              onClose: () => void navigate({ to: '/payroll', replace: true }),
            },
          })}
          onOpen={(m) => void navigate({ to: '/payroll/$id', params: { id: m.id } })}
        />
      )}
    </QueryView>
  );
}

export const TeacherPayrollListPage = () => <OwnPayroll />;

/** Eski havola: «Oyligim» ochiladi, oʻsha oy oynada. */
export function TeacherPayrollPage() {
  const { id } = useParams({ from: '/payroll/$id' });
  return <OwnPayroll openId={id} />;
}

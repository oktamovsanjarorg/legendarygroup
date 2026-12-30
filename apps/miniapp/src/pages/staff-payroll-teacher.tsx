import { miniappMessages as t } from '@lg/i18n';
import { useNavigate, useParams } from '@tanstack/react-router';
import { useClock } from '../data/deps.js';
import { QueryView } from '../data/query-view.js';
import { shiftPeriod } from '../data/staff-finance.js';
import { contractRow, useContracts, usePayrollRun } from '../data/staff-payroll.js';
import { Screen } from '../screens/staff/form-kit.js';
import { PeriodSwitch } from '../screens/staff/month-head.js';
import { PayrollTeacherView } from '../screens/staff/payroll-teacher.js';
import { ErrorNotice } from './notice.js';
import { useCallThen } from './use-call-then.js';

/** Oy almashtirish, avans va shartnoma — shu xodimning oʻzidan ochiladi. */
function useLinks(period: string, teacherId: string) {
  const navigate = useNavigate();
  const today = useClock().today();
  const contracts = useContracts().data;
  const row = contracts && contractRow(contracts, teacherId, today);
  return {
    current: today.slice(0, 7),
    onStep: (s: -1 | 1) =>
      void navigate({
        to: '/staff/payroll/run/$period/$teacherId',
        params: { period: shiftPeriod(period, s), teacherId },
        replace: true,
      }),
    onAdvance: () =>
      void navigate({ to: '/staff/payroll/advances/new', search: { teacherId } as never }),
    contract: row && {
      terms: row.terms,
      onOpen: () =>
        row.id
          ? void navigate({ to: '/staff/payroll/contracts/$id', params: { id: row.id } })
          : void navigate({ to: '/staff/payroll/contracts' }),
    },
  };
}

/** MS-28a Bitta xodim oyligi: qoldiq, «Berildi» belgisi, qatorlar (T-157, T-522). */
export function StaffPayrollTeacherPage() {
  const { period, teacherId } = useParams({ from: '/staff/payroll/run/$period/$teacherId' });
  const navigate = useNavigate();
  const { call, run: send } = useCallThen(() => undefined);
  const links = useLinks(period, teacherId);
  return (
    <QueryView query={usePayrollRun(period)}>
      {(run) => {
        const summary = run?.teachers.find((s) => s.teacherId === teacherId);
        if (!run || !summary)
          return (
            <Screen
              title={t.staffPayroll.title}
              action={
                <PeriodSwitch period={period} current={links.current} onStep={links.onStep} />
              }
            >
              <p className="px-1 text-text-muted">{t.staffPayroll.notYet}</p>
            </Screen>
          );
        return (
          <>
            <ErrorNotice error={call.error} />
            <PayrollTeacherView
              period={period}
              {...links}
              summary={summary}
              status={run.status}
              busy={call.isPending}
              onAdjust={() =>
                void navigate({
                  to: '/staff/payroll/run/$period/$teacherId/bonus',
                  params: { period, teacherId },
                })
              }
              onRemove={(i) =>
                send({ path: `/payroll/runs/${run.id}/adjustments/${i.id}`, method: 'DELETE' })
              }
              onGive={(amount) =>
                send({
                  path: `/payroll/runs/${run.id}/payouts`,
                  body: { teacherId, amount: amount.toString() },
                })
              }
              onRemoveGiven={(x) =>
                send({ path: `/payroll/runs/${run.id}/payouts/${x.id}`, method: 'DELETE' })
              }
            />
          </>
        );
      }}
    </QueryView>
  );
}

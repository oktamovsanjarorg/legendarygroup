import { miniappMessages as t } from '@lg/i18n';
import { useNavigate, useParams } from '@tanstack/react-router';
import { QueryView } from '../data/query-view.js';
import { usePayrollRun } from '../data/staff-payroll.js';
import { PayrollTeacherView } from '../screens/staff/payroll-teacher.js';
import { ErrorNotice } from './notice.js';
import { useCallThen } from './use-call-then.js';

/** MS-28a Bitta xodim oyligi: qoldiq, «Berildi» belgisi, qatorlar (T-157, T-522). */
export function StaffPayrollTeacherPage() {
  const { period, teacherId } = useParams({ from: '/staff/payroll/run/$period/$teacherId' });
  const navigate = useNavigate();
  const { call, run: send } = useCallThen(() => undefined);
  return (
    <QueryView query={usePayrollRun(period)}>
      {(run) => {
        const summary = run?.teachers.find((s) => s.teacherId === teacherId);
        if (!run || !summary) return <p className="p-4 text-text-muted">{t.staffPayroll.notYet}</p>;
        return (
          <>
            <ErrorNotice error={call.error} />
            <PayrollTeacherView
              period={period}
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

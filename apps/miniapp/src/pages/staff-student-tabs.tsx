import { useNavigate, useParams } from '@tanstack/react-router';
import { QueryView } from '../data/query-view.js';
import { useResultsFile, useStudentResults } from '../data/results.js';
import { useResultsPeriod } from '../data/results-period.js';
import { useStudentFinance } from '../data/staff-payments.js';
import { StudentResultsView } from '../screens/results/student.js';
import { StudentFinanceView } from '../screens/staff/student-finance.js';
import { useMe } from '../session/session.js';
import { useFileActions } from './file-actions.js';
import { StudentHeadBar } from './staff-student-head.js';

/** Oʻquvchi kartasi → «Natijalar» (T-214, T-552). */
export function StaffStudentResultsPage() {
  const { id } = useParams({ from: '/staff/student/$id/results' });
  const { range, props } = useResultsPeriod();
  const file = useFileActions(
    useResultsFile({ report: 'student', query: { ...range, studentId: id } }),
  );
  return (
    <>
      {file.notice}
      <StudentHeadBar id={id} tab="results" />
      <QueryView query={useStudentResults(id, range)}>
        {(data) => <StudentResultsView data={data} period={props} file={file.props} inCard />}
      </QueryView>
    </>
  );
}

/** Oʻquvchi kartasi → «Toʻlovlar»: hisobi (T-153, T-552). */
export function StaffStudentFinancePage() {
  const { id } = useParams({ from: '/staff/student/$id/finance' });
  const navigate = useNavigate();
  const { permissions } = useMe();
  const canRefund =
    permissions.includes('payment.refund') || permissions.includes('payment.create');
  return (
    <>
      <StudentHeadBar id={id} tab="finance" />
      <QueryView query={useStudentFinance(id)}>
        {(d) => (
          <StudentFinanceView
            f={d}
            onInvoice={(invoiceId) =>
              void navigate({
                to: '/staff/student/$id/invoice/$invoiceId',
                params: { id, invoiceId },
              })
            }
            onPayment={(p) => void navigate({ to: '/staff/payments/$id', params: { id: p } })}
            onRefund={
              canRefund
                ? () => void navigate({ to: '/staff/student/$id/refund', params: { id } })
                : undefined
            }
          />
        )}
      </QueryView>
    </>
  );
}

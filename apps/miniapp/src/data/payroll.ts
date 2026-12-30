import type { OwnPayrollMonth, PayrollRunDetail } from '@lg/contracts';
import { useQuery } from '@tanstack/react-query';
import { useApi } from './deps.js';
import { payrollDetail, payrollMonths } from './payroll-map.js';

/** MT-11 ustoz oyligi (FR-SAL-4): faqat o'ziniki — server cheklaydi (payroll.view_own). */
export function useOwnPayroll(enabled = true) {
  const api = useApi();
  return useQuery({
    queryKey: ['teacher', 'payroll'],
    enabled,
    queryFn: async () => payrollMonths(await api.request<OwnPayrollMonth[]>('/payroll/my')),
  });
}

export function useOwnPayrollDetail(runId: string | undefined) {
  const api = useApi();
  return useQuery({
    queryKey: ['teacher', 'payroll', runId],
    enabled: runId !== undefined,
    queryFn: async () =>
      payrollDetail(await api.request<PayrollRunDetail>(`/payroll/runs/${runId}`)),
  });
}

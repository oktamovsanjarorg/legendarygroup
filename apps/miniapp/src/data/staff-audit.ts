import type { AuditLogItem, StaffActivityItem, SuspiciousActivityItem } from '@lg/contracts';
import type { miniappMessages as t } from '@lg/i18n';
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { useApi } from './deps.js';

const KEY = ['staff', 'audit'] as const;
const PAGE = 50;
export type AuditFilter = keyof typeof t.audit.filters;

/** Amal kodi boshlanishlari (`GET /audit/logs?action=a.,b.`). */
const PREFIX: Record<Exclude<AuditFilter, 'all'>, string> = {
  billing: 'billing.,payment,submission.,expense.,payroll.,contract.,advance.,receipt.',
  student: 'student.,student_,enrollment.,guardian,lead.',
  attendance: 'attendance.,absence_',
  lesson: 'lesson.,group.,holiday.',
  settings: 'settings.,user.,staff.,rbac.,course.,room.',
  auth: 'auth.',
};

export function useAuditLog(filter: AuditFilter) {
  const api = useApi();
  return useInfiniteQuery({
    queryKey: [...KEY, 'log', filter],
    queryFn: ({ pageParam }) =>
      api.request<AuditLogItem[]>(
        `/audit/logs?limit=${PAGE}&offset=${pageParam}${filter === 'all' ? '&hideLogins=1' : `&action=${PREFIX[filter]}`}`,
      ),
    initialPageParam: 0,
    getNextPageParam: (last, pages) => (last.length < PAGE ? undefined : pages.length * PAGE),
  });
}

/** Bitta yozuv: roʻyxatdan — keshdagisi, havoladan — serverdan. */
export function useAuditItem(id: string) {
  const api = useApi();
  return useQuery({
    queryKey: auditItemKey(id),
    queryFn: () => api.request<AuditLogItem>(`/audit/logs/${id}`),
    staleTime: Number.POSITIVE_INFINITY,
  });
}

export const auditItemKey = (id: string) => [...KEY, 'item', id];

export function useSuspicious() {
  const api = useApi();
  return useQuery({
    queryKey: [...KEY, 'suspicious'],
    queryFn: () => api.request<SuspiciousActivityItem[]>('/audit/suspicious?limit=100'),
  });
}

export function useStaffActivity(period: string) {
  const api = useApi();
  return useQuery({
    queryKey: [...KEY, 'staff', period],
    queryFn: () => api.request<StaffActivityItem[]>(`/audit/staff-activity?period=${period}`),
  });
}

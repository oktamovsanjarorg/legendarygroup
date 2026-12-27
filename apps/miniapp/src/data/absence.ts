import type { AbsenceDay } from '@lg/contracts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { AbsenceForm } from '../screens/guardian/absence.js';
import { useApi } from './deps.js';

const key = (studentId: string | undefined) => ['absence', 'days', studentId] as const;

/** FR-ATT-7: yaqin dars kunlari va shu kunga oldin aytilgan sabab. */
export function useAbsenceDays(studentId: string | undefined) {
  const api = useApi();
  return useQuery({
    queryKey: key(studentId),
    enabled: Boolean(studentId),
    queryFn: async () =>
      (
        await api.request<{ items: AbsenceDay[] }>(
          `/attendance/absence-notices/days?studentId=${studentId}`,
        )
      ).items,
  });
}

/** Oldindan aytish; shu kunga qayta aytilsa — sabab yangilanadi. */
export function useSendAbsence(studentId: string) {
  const api = useApi();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: AbsenceForm) =>
      api.request('/attendance/absence-notices', { method: 'POST', body: { studentId, ...v } }),
    onSettled: () => qc.invalidateQueries({ queryKey: key(studentId) }),
  });
}

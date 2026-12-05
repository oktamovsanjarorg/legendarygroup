import type {
  GroupDetail,
  StudentBillingSetupRequest,
  StudentBillingSetupState,
} from '@lg/contracts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useApi } from './deps.js';

export { monthsBefore, type SetupGroup, type SetupRow, setupRequest } from '@lg/ui-core';

export function useBillingSetupState(studentId: string, enabled: boolean) {
  const api = useApi();
  return useQuery({
    queryKey: ['staff', 'setup', studentId],
    queryFn: () => api.request<StudentBillingSetupState>(`/billing/students/${studentId}/setup`),
    enabled,
  });
}

export function useGroupPrices(groupIds: readonly string[]) {
  const api = useApi();
  return useQuery({
    queryKey: ['staff', 'group-prices', ...groupIds],
    queryFn: async () =>
      Object.fromEntries(
        await Promise.all(
          groupIds.map(async (id) => {
            const g = await api.request<GroupDetail>(`/groups/${id}`);
            return [id, BigInt(g.monthlyPrice)] as const;
          }),
        ),
      ),
  });
}

export function useBillingSetup(studentId: string) {
  const api = useApi();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: StudentBillingSetupRequest) =>
      api.request<StudentBillingSetupState>(`/billing/students/${studentId}/setup`, {
        method: 'POST',
        body,
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['staff'] });
      void qc.invalidateQueries({ queryKey: ['billing'] });
    },
  });
}

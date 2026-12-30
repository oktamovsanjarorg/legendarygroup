import type { GuardianCoverage, ParentConnectStudent } from '@lg/contracts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useApi } from './deps.js';

const KEY = ['staff', 'guardian-coverage'] as const;
/** QR oynasi ochiq turganda kim kirganini shu oraliqda soʻraydi. */
export const LIVE_MS = 3000;

/** F-01: ota-onasi botda yoʻq oʻquvchilar — sonlar va guruhlar. */
export function useGuardianCoverage(enabled = true) {
  const api = useApi();
  return useQuery({
    queryKey: KEY,
    queryFn: () => api.request<GuardianCoverage>('/students/guardian-coverage'),
    enabled,
  });
}

/** Botdagi oʻquvchilardan ota-onasini ulashni soʻrash. */
export function useRemindParents() {
  const api = useApi();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () =>
      api.request<{ count: number }>('/students/guardian-coverage/remind', { method: 'POST' }),
    onSettled: () => qc.invalidateQueries({ queryKey: KEY }),
  });
}

/** Guruhda kim botda, kimning ota-onasi ulangan — jonli. */
export function useParentConnect(groupId: string) {
  const api = useApi();
  return useQuery({
    queryKey: [...KEY, groupId],
    queryFn: () => api.request<ParentConnectStudent[]>(`/groups/${groupId}/parent-connect`),
    refetchInterval: LIVE_MS,
  });
}

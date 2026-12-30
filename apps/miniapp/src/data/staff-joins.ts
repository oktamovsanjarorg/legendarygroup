import type { JoinDecision, StudentJoinRequestItem } from '@lg/contracts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useApi } from './deps.js';

const KEY = ['staff', 'join-requests'] as const;

/** T-229: botga havolasiz kelgan, ustoz/admin qarorini kutayotganlar (eng eskisi birinchi). */
export function useJoinRequests(enabled = true, refetchInterval: number | false = false) {
  const api = useApi();
  return useQuery({
    queryKey: KEY,
    queryFn: () => api.request<StudentJoinRequestItem[]>('/students/join-requests'),
    enabled,
    refetchInterval,
  });
}

/** Qaror: bogʻlash / guruhga qoʻshish / rad etish. Roʻyxat va oʻquvchilar yangilanadi. */
export function useDecideJoin() {
  const api = useApi();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, decision }: { id: string; decision: JoinDecision }) =>
      api.request<{ result: string }>(`/students/join-requests/${id}/decide`, {
        method: 'POST',
        body: decision,
      }),
    // Boshqa xodim hal qilgan boʻlsa ham (409) — roʻyxat yangilanadi.
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: KEY });
      void qc.invalidateQueries({ queryKey: ['staff', 'students'] });
    },
  });
}

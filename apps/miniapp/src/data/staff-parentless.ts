import type { GuardianCoverage } from '@lg/contracts';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useApi } from './deps.js';

const KEY = ['staff', 'guardian-coverage'] as const;

/** F-01: ota-onasi botda yoʻq oʻquvchilar — umumiy son va guruhlar boʻyicha. */
export function useGuardianCoverage(enabled = true) {
  const api = useApi();
  return useQuery({
    queryKey: KEY,
    queryFn: () => api.request<GuardianCoverage>('/students/guardian-coverage'),
    enabled,
  });
}

/** Guruh QR varaqi — xodimning bot chatiga PDF sifatida (ADR 0011). */
export function useSendGuardianSheet() {
  const api = useApi();
  return useMutation({
    mutationFn: (groupId: string) =>
      api.request<{ status: 'queued'; count: number }>(`/groups/${groupId}/guardian-sheet/send`, {
        method: 'POST',
      }),
  });
}

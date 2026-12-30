import type { ArchiveKind, ArchiveResponse, Permission } from '@lg/contracts';
import { useMutation, useQueries, useQueryClient } from '@tanstack/react-query';
import { useApi } from './deps.js';

/** Har tur — oʻchirishdagi ruxsat bilan bir xil (server ham tekshiradi). */
const KINDS: readonly (readonly [ArchiveKind, Permission])[] = [
  ['enrollment', 'student.manage'],
  ['expense', 'expense.manage'],
  ['contract', 'payroll.manage'],
  ['oral_check', 'grade.write'],
  ['payment_card', 'settings.manage'],
];

/** T-605: ruxsat etilgan turlarning arxivi. */
export function useArchive(permissions: readonly string[]) {
  const api = useApi();
  const kinds = KINDS.filter(([, p]) => permissions.includes(p)).map(([kind]) => kind);
  return useQueries({
    queries: kinds.map((kind) => ({
      queryKey: ['staff', 'archive', kind],
      queryFn: () => api.request<ArchiveResponse>(`/archive/${kind}`),
    })),
    combine: (results) => ({
      isPending: results.some((r) => r.isPending),
      error: results.find((r) => r.error)?.error ?? null,
      groups: kinds.map((kind, i) => ({ kind, items: results[i]?.data?.items ?? [] })),
      refetch: () => results.forEach((r) => void r.refetch()),
    }),
  });
}

export function useRestore() {
  const api = useApi();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ kind, id }: { kind: ArchiveKind; id: string }) =>
      api.request(`/archive/${kind}/${id}/restore`, { method: 'POST' }),
    // Qaytgan yozuv xarajat, oylik, qarz — qaysi ekranda boʻlsa ham koʻrinsin.
    onSettled: () => qc.invalidateQueries(),
  });
}

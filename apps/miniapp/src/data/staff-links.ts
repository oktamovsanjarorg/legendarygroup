import type {
  GuardianLinkRequest,
  ApproveGuardianLinkRequest as Approve,
  StudentListRow,
} from '@lg/contracts';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useApi } from './deps.js';

const KEY = ['staff', 'link-requests'] as const;
export type Relation = NonNullable<Approve['relation']>;

/** MS-11: kutilayotgan so'rovlar, eng eskisi birinchi (navbat). */
export function useLinkRequests(enabled = true) {
  const api = useApi();
  return useQuery({
    queryKey: KEY,
    enabled,
    queryFn: async () => {
      const r = await api.request<{ items: GuardianLinkRequest[] }>(
        '/guardians/link-requests?status=pending&limit=100',
      );
      return [...r.items].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    },
  });
}

/** Farzandni tanlash: qidirmasdan — A–Z ro'yxat, yozilsa — ism/ID (qarzsiz; T-178).
 *  Ota-onasi yoʻqlar birinchi (T-624). */
export function useStudentPick(q: string) {
  const api = useApi();
  const query = q.trim();
  return useQuery({
    queryKey: ['staff', 'pick', query],
    placeholderData: keepPreviousData,
    queryFn: async () => {
      const found = await api.request<{ items: StudentListRow[] }>(
        `/students?sort=name&limit=100${query.length >= 2 ? `&q=${encodeURIComponent(query)}` : ''}`,
      );
      return [...found.items]
        .sort((a, b) => Number(!!a.guardian) - Number(!!b.guardian))
        .slice(0, 20);
    },
  });
}

export type LinkDecision =
  | { kind: 'approve'; req: GuardianLinkRequest; studentId: string; relation: Relation }
  | { kind: 'reject'; req: GuardianLinkRequest; reason: string };

export function useDecideLink() {
  const api = useApi();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (d: LinkDecision) =>
      api.request(`/guardians/link-requests/${d.req.id}/${d.kind}`, {
        method: 'POST',
        body:
          d.kind === 'approve'
            ? { studentId: d.studentId, relation: d.relation }
            : { reason: d.reason },
      }),
    onSettled: () => qc.invalidateQueries({ queryKey: KEY }),
  });
}

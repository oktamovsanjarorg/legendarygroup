import type { PaperAnswersView, PaperRosterItem } from '@lg/contracts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useApi } from './deps.js';

const key = (testId: string) => ['online-teacher', testId, 'paper'] as const;

/** T-279: test kuni guruhdagi oʻquvchilar va kiritilgan javoblar. */
export function usePaperRoster(testId: string) {
  const api = useApi();
  return useQuery({
    queryKey: key(testId),
    queryFn: () => api.request<PaperRosterItem[]>(`/tests/${testId}/paper`),
  });
}

/** Bitta oʻquvchining javoblar qatori; saqlangach roʻyxat va MT-14 yangilanadi. */
export function useEnterPaper(testId: string) {
  const api = useApi();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { studentId: string; answers: string }) =>
      api.request<PaperAnswersView>(`/tests/${testId}/paper`, { method: 'PUT', body }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['online-teacher', testId] }),
  });
}

/** Saqlangach keyingi kiritilmagan oʻquvchi (roʻyxat tartibida, aylanib). */
export function nextPending(roster: readonly PaperRosterItem[], afterId: string): string | null {
  const i = roster.findIndex((r) => r.studentId === afterId);
  const order = [...roster.slice(i + 1), ...roster.slice(0, Math.max(i, 0))];
  return order.find((r) => r.answers === null)?.studentId ?? null;
}

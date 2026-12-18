import type {
  CreateOralCheckInput,
  OralCheckDetail,
  OralChecksResponse,
  UpdateOralCheckInput,
} from '@lg/contracts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useApi } from './deps.js';

/** T-319 «Savol-javob» (BR-48) — ustoz ekranlari uchun so'rovlar. */
export const ORAL_KEY = ['oral-checks'] as const;

export type OralRoster = Pick<OralCheckDetail, 'editable' | 'roster'>;

export function useOralChecks(groupId: string) {
  const api = useApi();
  return useQuery({
    queryKey: [...ORAL_KEY, 'group', groupId],
    queryFn: () => api.request<OralChecksResponse>(`/oral-checks?groupId=${groupId}`),
    enabled: Boolean(groupId),
  });
}

/** Yangi savol-javob: sanadagi guruh ro'yxati. */
export function useOralRoster(groupId: string, date: string) {
  const api = useApi();
  return useQuery({
    queryKey: [...ORAL_KEY, 'roster', groupId, date],
    queryFn: () => api.request<OralRoster>(`/oral-checks/roster?groupId=${groupId}&date=${date}`),
    enabled: Boolean(groupId && date),
  });
}

export function useOralCheck(id: string) {
  const api = useApi();
  return useQuery({
    queryKey: [...ORAL_KEY, 'detail', id],
    queryFn: () => api.request<OralCheckDetail>(`/oral-checks/${id}`),
    enabled: Boolean(id),
  });
}

/** Yaratish (`id` yo'q) yoki tahrirlash; ro'yxat va progress keshi yangilanadi. */
export function useSaveOral(id?: string) {
  const api = useApi();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: CreateOralCheckInput) =>
      id
        ? api.request<OralCheckDetail>(`/oral-checks/${id}`, {
            method: 'PUT',
            body: {
              topic: body.topic,
              date: body.date,
              marks: body.marks,
            } satisfies UpdateOralCheckInput,
          })
        : api.request<OralCheckDetail>('/oral-checks', { method: 'POST', body }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ORAL_KEY }),
  });
}

export function useDeleteOral(id: string) {
  const api = useApi();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => api.request<{ success: true }>(`/oral-checks/${id}`, { method: 'DELETE' }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ORAL_KEY }),
  });
}

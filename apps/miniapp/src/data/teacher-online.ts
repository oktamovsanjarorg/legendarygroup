import type {
  AnswerKeyView,
  CreateOnlineTestRequest,
  OnlineTestView,
  TestAnalysisView,
  TestRaschView,
} from '@lg/contracts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useApi } from './deps.js';

const KEY = ['online-teacher'] as const;

export function useCreateOnline() {
  const api = useApi();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (req: CreateOnlineTestRequest) =>
      api.request<OnlineTestView>('/tests/online', { method: 'POST', body: req }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['tests'] }),
  });
}

/** MT-14: test (kalitsiz) va savol tahlili. */
export function useOnlineTest(id: string) {
  const api = useApi();
  return useQuery({
    queryKey: [...KEY, id],
    queryFn: async () => {
      const [test, analysis] = await Promise.all([
        api.request<OnlineTestView>(`/tests/${id}/online`),
        api.request<TestAnalysisView>(`/tests/${id}/analysis`),
      ]);
      return { test, analysis };
    },
  });
}

/** MT-13: mavjud kalit (tahrir uchun). */
export function useAnswerKey(id: string) {
  const api = useApi();
  return useQuery({
    queryKey: [...KEY, id, 'key'],
    queryFn: async () => {
      const [test, key] = await Promise.all([
        api.request<OnlineTestView>(`/tests/${id}/online`),
        api.request<AnswerKeyView>(`/tests/${id}/key`),
      ]);
      return { test, key };
    },
  });
}

/** Kalitni saqlash; `open` — so'ng testni ochish (MT-13 «Saqlash va ochish»). */
export function useSaveKey(id: string) {
  const api = useApi();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      text,
      written,
      open,
    }: {
      text: string;
      written?: string;
      open: boolean;
    }) => {
      await api.request(`/tests/${id}/key`, {
        method: 'PUT',
        body: { text, ...(written?.trim() ? { written } : {}) },
      });
      if (open) await api.request(`/tests/${id}/open`, { method: 'POST' });
    },
    onSuccess: () => void qc.invalidateQueries({ queryKey: [...KEY, id] }),
  });
}

/** Ochish / yopish (MT-14). */
export function useSetOpen(id: string) {
  const api = useApi();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (open: boolean) =>
      api.request<OnlineTestView>(`/tests/${id}/${open ? 'open' : 'close'}`, { method: 'POST' }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: [...KEY, id] }),
  });
}

/** Savollar faylini biriktirish (`test_paper`, T-275). */
export function useAttachFile(id: string) {
  const api = useApi();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (fileId: string) =>
      api.request<OnlineTestView>(`/tests/${id}/online`, { method: 'PATCH', body: { fileId } }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: [...KEY, id] }),
  });
}

/** T-281: Rasch standart ball va daraja (≥ 15 topshiruvchi bo'lmasa `ready: false`). */
export function useRasch(id: string) {
  const api = useApi();
  return useQuery({
    queryKey: [...KEY, id, 'rasch'],
    queryFn: () => api.request<TestRaschView>(`/tests/${id}/rasch`),
  });
}

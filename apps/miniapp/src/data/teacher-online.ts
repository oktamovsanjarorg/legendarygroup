import type { AnswerKeyView, OnlineTestView, TestAnalysisView, TestRaschView } from '@lg/contracts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useApi } from './deps.js';
import { TESTS_KEY } from './tests.js';

const KEY = ['online-teacher'] as const;

/** Test oʻzgardi: roʻyxatlar, test sahifasi va kalit qayta oʻqiladi. */
export function useRefreshTests() {
  const qc = useQueryClient();
  return () => {
    void qc.invalidateQueries({ queryKey: TESTS_KEY });
    void qc.invalidateQueries({ queryKey: KEY });
  };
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

/** Qayta baholash navbatda bajariladi — natijalar bir necha soniyadan keyin yana oʻqiladi. */
const REGRADE_MS = [3000, 10_000];

export function useSaveKey(id: string) {
  const api = useApi();
  const refresh = useRefreshTests();
  return useMutation({
    mutationFn: ({ text, written }: { text: string; written?: string }) =>
      api.request(`/tests/${id}/key`, {
        method: 'PUT',
        body: { text, ...(written?.trim() ? { written } : {}) },
      }),
    onSuccess: () => {
      refresh();
      for (const ms of REGRADE_MS) setTimeout(refresh, ms);
    },
  });
}

/** Ochish / yopish (MT-14). */
export function useSetOpen(id: string) {
  const api = useApi();
  const refresh = useRefreshTests();
  return useMutation({
    mutationFn: (open: boolean) =>
      api.request<OnlineTestView>(`/tests/${id}/${open ? 'open' : 'close'}`, { method: 'POST' }),
    onSuccess: refresh,
  });
}

/** Savollar faylini biriktirish (`test_paper`, T-275). */
export function useAttachFile(id: string) {
  const api = useApi();
  const refresh = useRefreshTests();
  return useMutation({
    mutationFn: (fileId: string) =>
      api.request<OnlineTestView>(`/tests/${id}/online`, { method: 'PATCH', body: { fileId } }),
    onSuccess: refresh,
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

import type { AttemptView, MyOnlineTestItem } from '@lg/contracts';
import { ApiError } from '@lg/ui-core';
import { useWebApp } from '@lg/ui-tg';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useApi } from './deps.js';

const MINE = ['online-tests', 'mine'] as const;
export const attemptKey = (testId: string) => ['online-tests', 'attempt', testId] as const;
export const attemptPath = (testId: string) => `/tests/${testId}/attempt`;

/** M-STU-06: o'quvchining onlayn testlari. */
export function useMyTests() {
  const api = useApi();
  return useQuery({
    queryKey: MINE,
    queryFn: () => api.request<MyOnlineTestItem[]>('/tests/online/mine'),
  });
}

/** Urinish; boshlanmagan bo'lsa — null (404). */
export function useAttempt(testId: string) {
  const api = useApi();
  return useQuery({
    queryKey: attemptKey(testId),
    queryFn: async () => {
      try {
        return await api.request<AttemptView>(attemptPath(testId));
      } catch (e) {
        if (e instanceof ApiError && e.status === 404 && e.code === 'NOT_FOUND') return null;
        throw e;
      }
    },
  });
}

/** Boshlash (takror bosilsa server mavjud urinishni qaytaradi). */
export function useStartAttempt(testId: string) {
  const api = useApi();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => api.request<AttemptView>(attemptPath(testId), { method: 'POST' }),
    onSuccess: (a) => {
      qc.setQueryData(attemptKey(testId), a);
      void qc.invalidateQueries({ queryKey: MINE });
    },
  });
}

/** Vaqt tugab yoki test yopilib, serverga yetib bormagan javoblar soni (shu seansda). */
export function useLostAnswers(testId: string) {
  const qc = useQueryClient();
  const key = ['online-tests', 'lost', testId] as const;
  const { data } = useQuery({
    queryKey: key,
    queryFn: () => 0,
    initialData: 0,
    staleTime: Infinity,
  });
  return { lost: data, report: (n: number) => void (n && qc.setQueryData(key, n)) };
}

/** Topshirilgan/yopilgan urinish keshga yoziladi va ro'yxat yangilanadi. */
export function useAttemptDone(testId: string) {
  const qc = useQueryClient();
  return (a: AttemptView | null) => {
    if (a) qc.setQueryData(attemptKey(testId), a);
    else void qc.invalidateQueries({ queryKey: attemptKey(testId) });
    void qc.invalidateQueries({ queryKey: MINE });
  };
}

/** Test savollari fayli (urinish boshlangach): 5 daqiqalik havola Telegram koʻruvchisida. */
export function useOpenTestFile(testId: string) {
  const api = useApi();
  const wa = useWebApp();
  return useMutation({
    mutationFn: () => api.request<{ url: string }>(`${attemptPath(testId)}/file`),
    onSuccess: (r) => wa.openLink(r.url),
  });
}

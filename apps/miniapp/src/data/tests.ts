import type {
  CreateTestRequest,
  ExcelImportConfirmRequest,
  ImportPreviewResponse,
  RecordTestResultsRequest,
  RosterResult,
  TestDetailResponse,
  TestItem,
  TestScoreSheet,
} from '@lg/contracts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRef } from 'react';
import { useApi } from './deps.js';

export const TESTS_KEY = ['tests'] as const;

/** MT-08: Test detallari va kiritilgan natijalar. */
export function useTestDetail(testId: string) {
  const api = useApi();
  return useQuery({
    queryKey: [...TESTS_KEY, 'detail', testId],
    queryFn: () => api.request<TestDetailResponse>(`/tests/${testId}`),
    enabled: Boolean(testId),
  });
}

/** T-556: ball varagʻi — test kuni guruhda boʻlganlar, titul kodi, kelmaganlar. */
export function useScoreSheet(testId: string) {
  const api = useApi();
  return useQuery({
    queryKey: [...TESTS_KEY, 'sheet', testId],
    queryFn: () => api.request<TestScoreSheet>(`/tests/${testId}/score-sheet`),
  });
}

/** MT-07: Qogʻoz test yaratish (guruh ustozi, T-535). */
export function useCreateTest(groupId: string) {
  const api = useApi();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: Omit<CreateTestRequest, 'groupId'>) =>
      api.request<TestItem>('/tests', {
        method: 'POST',
        body: { ...body, groupId },
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: TESTS_KEY });
    },
  });
}

/** MT-08: Excel natijalarini serverda tahlil qilish (oldindan ko'rish). */
export function useImportPreview(testId: string) {
  const api = useApi();
  return useMutation({
    mutationFn: (fileBase64: string) =>
      api.request<ImportPreviewResponse>(`/tests/${testId}/import-preview`, {
        method: 'POST',
        body: { fileBase64 },
      }),
  });
}

/** MT-08: Excel natijalarini tasdiqlash va saqlash (atomar, BR-35). */
export function useImportConfirm(testId: string) {
  const api = useApi();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: ExcelImportConfirmRequest) =>
      api.request<{ success: true }>(`/tests/${testId}/import-confirm`, {
        method: 'POST',
        body,
      }),
    // Kutiladi: tugma yangi ballar kelgach oʻzgarsin (soʻrash oynasida sanoq toʻgʻri boʻladi).
    onSuccess: () => qc.invalidateQueries({ queryKey: TESTS_KEY }),
  });
}

/** MT-08: Test natijalarini e'lon qilish (ota-onaga xabar boradi, BR-35). */
export function usePublishTest(testId: string) {
  const api = useApi();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () =>
      api.request<TestItem>(`/tests/${testId}/publish`, {
        method: 'POST',
        body: {},
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: TESTS_KEY });
    },
  });
}

/** T-312: dars kuni guruhda bo'lganlar (API natija qabul qiladigan ro'yxat bilan bir xil). */
export function useTestRoster(groupId: string, date: string | undefined) {
  const api = useApi();
  return useQuery({
    queryKey: ['roster', groupId, date],
    queryFn: () =>
      api.request<RosterResult>(
        `/groups/${groupId}/students?${new URLSearchParams({ date: date ?? '' }).toString()}`,
      ),
    enabled: Boolean(groupId && date),
  });
}

/** T-311: ballarni qo'lda saqlash (FR-GRD-3, `POST /tests/:id/results`). */
export function useRecordResults(testId: string) {
  const api = useApi();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: RecordTestResultsRequest) =>
      api.request<{ success: true }>(`/tests/${testId}/results`, { method: 'POST', body }),
    // Kutiladi: tugma yangi ballar kelgach oʻzgarsin (soʻrash oynasida sanoq toʻgʻri boʻladi).
    onSuccess: () => qc.invalidateQueries({ queryKey: TESTS_KEY }),
  });
}

/** MT-08: Excel namuna shablon — bot chatiga (ADR 0008 §5; WebView'da yuklab olish ishonchsiz). */
export function useSendTemplate() {
  const api = useApi();
  return useMutation({
    mutationFn: (testId: string) =>
      api.request<{ status: 'queued' }>(`/tests/${testId}/template/send`, {
        method: 'POST',
        body: {},
      }),
  });
}

export interface QuickTestInput {
  title: string;
  date: string;
  maxScore: number;
  results: { studentId: string; score: number }[];
}

/**
 * T-312: tezkor test — yaratish va ballar bitta bosishda. Ballar saqlanmay qolsa, yaratilgan test qayta
 * ishlatiladi (ikkinchi bosish yangi test ochmaydi).
 */
export function useQuickTest(groupId: string) {
  const api = useApi();
  const qc = useQueryClient();
  const created = useRef<string | null>(null);
  return useMutation({
    mutationFn: async (input: QuickTestInput) => {
      const { results, ...test } = input;
      created.current ??= (
        await api.request<TestItem>('/tests', {
          method: 'POST',
          body: { ...test, groupId, sections: [] },
        })
      ).id;
      const testId = created.current;
      await api.request(`/tests/${testId}/results`, { method: 'POST', body: { results } });
      return testId;
    },
    onSettled: () => void qc.invalidateQueries({ queryKey: TESTS_KEY }),
  });
}

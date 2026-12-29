import type {
  AttentionResponse,
  JournalResponse,
  OverviewBy,
  OverviewResponse,
  ResultsReportRequest,
  StudentResultsResponse,
  TestResultsResponse,
} from '@lg/contracts';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useApi } from './deps.js';
import { useFileDelivery } from './file-delivery.js';
import { periodRange, shiftPeriod } from './staff-finance.js';

/** «Natijalar» (T-214): ekran ma'lumoti, yuklab olish va botga yuborish. */

const KEY = ['results'] as const;

/** Davr: 0 — bitta kun (T-238), qolgani — oylar soni. */
export type Span = 0 | 1 | 3 | 12;
export const SPANS: readonly Span[] = [0, 1, 3, 12];

/** Tanlangan oy bilan tugaydigan davr: oy, chorak yoki yil. */
export function spanRange(period: string, span: Exclude<Span, 0>): { from: string; to: string } {
  return { from: periodRange(shiftPeriod(period, -(span - 1))).from, to: periodRange(period).to };
}

const qs = (o: Record<string, string>) => new URLSearchParams(o).toString();

export function useOverview(by: OverviewBy, p: { from: string; to: string }, enabled = true) {
  const api = useApi();
  return useQuery({
    queryKey: [...KEY, 'overview', by, p.from, p.to],
    enabled,
    queryFn: () => api.request<OverviewResponse>(`/results/overview?${qs({ by, ...p })}`),
    placeholderData: keepPreviousData,
  });
}

export function useAttention(p: { from: string; to: string }) {
  const api = useApi();
  return useQuery({
    queryKey: [...KEY, 'attention', p.from, p.to],
    queryFn: () => api.request<AttentionResponse>(`/results/attention?${qs(p)}`),
    placeholderData: keepPreviousData,
  });
}

export function useJournal(groupId: string, p: { from: string; to: string }) {
  const api = useApi();
  return useQuery({
    queryKey: [...KEY, 'journal', groupId, p.from, p.to],
    queryFn: () => api.request<JournalResponse>(`/results/journal?${qs({ groupId, ...p })}`),
    placeholderData: keepPreviousData,
  });
}

export function useStudentResults(
  studentId: string,
  p: { from: string; to: string },
  enabled = true,
) {
  const api = useApi();
  return useQuery({
    queryKey: [...KEY, 'student', studentId, p.from, p.to],
    enabled,
    queryFn: () =>
      api.request<StudentResultsResponse>(`/results/student?${qs({ studentId, ...p })}`),
    placeholderData: keepPreviousData,
  });
}

export function useTestResults(testId: string) {
  const api = useApi();
  return useQuery({
    queryKey: [...KEY, 'test', testId],
    queryFn: () => api.request<TestResultsResponse>(`/results/test?${qs({ testId })}`),
  });
}

/** Fayl (ADR 0011): botga kartochka (T-224). */
export function useResultsFile(request: ResultsReportRequest) {
  return useFileDelivery({
    send: '/results/send',
    sendBody: { request },
  });
}

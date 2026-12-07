import type {
  AttentionResponse,
  JournalResponse,
  OverviewBy,
  OverviewResponse,
  ResultsFormat,
  ResultsLinkResponse,
  ResultsReportRequest,
  ResultsSendResult,
  StudentResultsResponse,
  TestResultsResponse,
} from '@lg/contracts';
import { supports, useWebApp } from '@lg/ui-tg';
import { keepPreviousData, useMutation, useQuery } from '@tanstack/react-query';
import { useApi } from './deps.js';
import { periodRange, shiftPeriod } from './staff-finance.js';

/** «Natijalar» (T-214): ekran ma'lumoti, yuklab olish va botga yuborish. */

const KEY = ['results'] as const;

export type Span = 1 | 3 | 12;
export const SPANS: readonly Span[] = [1, 3, 12];

/** Tanlangan oy bilan tugaydigan davr: oy, chorak yoki yil. */
export function spanRange(period: string, span: Span): { from: string; to: string } {
  return { from: periodRange(shiftPeriod(period, -(span - 1))).from, to: periodRange(period).to };
}

const qs = (o: Record<string, string>) => new URLSearchParams(o).toString();

export function useOverview(by: OverviewBy, p: { from: string; to: string }) {
  const api = useApi();
  return useQuery({
    queryKey: [...KEY, 'overview', by, p.from, p.to],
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

export function useStudentResults(studentId: string, p: { from: string; to: string }) {
  const api = useApi();
  return useQuery({
    queryKey: [...KEY, 'student', studentId, p.from, p.to],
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

/**
 * Fayl (ADR 0011): havola → Telegram'ning o'z yuklab olish oynasi (`downloadFile`, 8.0+);
 * eski Telegram'da — havola brauzerda ochiladi. Botga — PDF va Excel bitta kartochkada.
 */
export function useResultsFile(request: ResultsReportRequest) {
  const api = useApi();
  const wa = useWebApp();
  const download = useMutation({
    mutationFn: (format: ResultsFormat) =>
      api.request<ResultsLinkResponse>('/results/link', {
        method: 'POST',
        body: { format, request },
      }),
    onSuccess: (r) => {
      if (wa.downloadFile && supports(wa, 'downloadFile'))
        wa.downloadFile({ url: r.url, file_name: r.fileName });
      else wa.openLink(r.url);
    },
  });
  const send = useMutation({
    mutationFn: () =>
      api.request<ResultsSendResult>('/results/send', { method: 'POST', body: { request } }),
  });
  return { download, send };
}

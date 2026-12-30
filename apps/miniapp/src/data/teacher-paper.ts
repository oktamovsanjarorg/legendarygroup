import type {
  PaperAnswersRequest,
  PaperAnswersView,
  PaperBatchResult,
  PaperImportPreview,
  PaperRosterItem,
} from '@lg/contracts';
import { errorMessages, importProblemText, isErrorCode } from '@lg/i18n';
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

/** Shablon (kod, F.I.Sh, «Javoblar») — bot chatiga (ADR 0008 §5; WebView'da yuklab olish ishonchsiz). */
export function useSendPaperTemplate(testId: string) {
  const api = useApi();
  return useMutation({
    mutationFn: () =>
      api.request<{ status: 'queued' }>(`/tests/${testId}/paper/template/send`, {
        method: 'POST',
        body: {},
      }),
  });
}

/** Excel'ni oldindan koʻrish — hech narsa saqlanmaydi. */
export function usePaperPreview(testId: string) {
  const api = useApi();
  return useMutation({
    mutationFn: (fileBase64: string) =>
      api.request<PaperImportPreview>(`/tests/${testId}/paper/preview`, {
        method: 'POST',
        body: { fileBase64 },
      }),
  });
}

/** Koʻrib chiqilgan qatorlar — har biri alohida baholanadi (xatolar `failed`da). */
export function useSavePaperBatch(testId: string) {
  const api = useApi();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (rows: PaperAnswersRequest[]) =>
      api.request<PaperBatchResult>(`/tests/${testId}/paper/batch`, {
        method: 'PUT',
        body: { rows },
      }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['online-teacher', testId] }),
  });
}

/** Saqlangach keyingi kiritilmagan oʻquvchi (roʻyxat tartibida, aylanib). */
export function nextPending(roster: readonly PaperRosterItem[], afterId: string): string | null {
  const i = roster.findIndex((r) => r.studentId === afterId);
  const order = [...roster.slice(i + 1), ...roster.slice(0, Math.max(i, 0))];
  return order.find((r) => r.answers === null)?.studentId ?? null;
}

export type PaperDecisions = ReadonlyMap<number, 'accept' | 'reject'>;

/**
 * BR-35: kod yoki aniq ism — saqlanadi; ism oʻxshashligi (`suggested`) — faqat ustoz tasdiqlasa.
 * Bitta oʻquvchi ikki qatorda boʻlsa — oxirgisi (Excel'da pastdagi tuzatish).
 */
export function paperBatchRows(
  preview: PaperImportPreview,
  decisions: PaperDecisions,
): PaperAnswersRequest[] {
  const byStudent = new Map<string, string>();
  for (const r of preview.rows) {
    if (r.matchType === 'suggested' && decisions.get(r.rowNumber) !== 'accept') continue;
    byStudent.delete(r.studentId);
    byStudent.set(r.studentId, r.answers);
  }
  return [...byStudent].map(([studentId, answers]) => ({ studentId, answers }));
}

/** Tasdiqlanmagan taklif bor-yoʻqligi. */
export const hasPendingSuggestions = (preview: PaperImportPreview, decisions: PaperDecisions) =>
  preview.rows.some((r) => r.matchType === 'suggested' && !decisions.has(r.rowNumber));

/** Sabab: maʼlum kod — `errorMessages`, domen matni (`3-savolda «z» …`) — oʻzi. */
export function paperReasonText(code: string, details?: unknown): string {
  if (Array.isArray(details) && typeof details[0] === 'string') return details[0];
  if (isErrorCode(code)) return errorMessages[code];
  return /^[A-Z_]+$/.test(code) ? importProblemText({ reason: code }) : code;
}

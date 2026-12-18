import type {
  CreateQuestionTestRequest,
  OnlineTestView,
  QuestionImportPreview,
} from '@lg/contracts';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useApi } from './deps.js';

/** Fayl → base64 (katta fayllarda stack to'lmasligi uchun bo'lak-bo'lak). */
export async function fileToBase64(file: File): Promise<string> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000)
    bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

/** F-07: faylni yuklab, oldindan ko'rish (hech narsa saqlanmaydi). */
export function usePreviewQuestions() {
  const api = useApi();
  return useMutation({
    mutationFn: async (file: File) =>
      api.request<QuestionImportPreview>('/tests/online/questions/preview', {
        method: 'POST',
        body: { fileName: file.name, fileBase64: await fileToBase64(file) },
      }),
  });
}

/** Savollar bilan test yaratish (bir yoki bir necha guruhga). */
export function useCreateQuestionTest() {
  const api = useApi();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (req: CreateQuestionTestRequest) =>
      api.request<{ tests: OnlineTestView[] }>('/tests/online/questions', {
        method: 'POST',
        body: req,
      }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['tests'] }),
  });
}

export function useSendQuestionTemplate() {
  const api = useApi();
  return useMutation({
    mutationFn: () =>
      api.request<{ status: 'queued' }>('/tests/online/questions/template/send', {
        method: 'POST',
        body: {},
      }),
  });
}

/** Yaratilgan testlarni ochish (o'quvchilarga bot xabari server tomonida ketadi). */
export function useOpenTests() {
  const api = useApi();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (ids: readonly string[]) => {
      for (const id of ids) await api.request(`/tests/${id}/open`, { method: 'POST' });
    },
    onSettled: () => void qc.invalidateQueries({ queryKey: ['tests'] }),
  });
}

import type { CreateFeedbackInput, FeedbackResponse, RoleCode } from '@lg/contracts';
import { useMutation } from '@tanstack/react-query';
import { useApi } from './deps.js';

export interface FeedbackDraft {
  text: string;
  fileId: string | null;
  /** Qaysi ekrandan ochilgan (router yo'li). */
  screen: string;
  role: RoleCode | undefined;
  telegram: { version: string; platform: string };
}

/** C-05 (T-118): kontekst avtomatik — ekran, rol, ilova va Telegram versiyasi. */
export function feedbackBody(d: FeedbackDraft): CreateFeedbackInput {
  return {
    type: 'general',
    text: d.text,
    fileId: d.fileId,
    screen: d.screen.slice(0, 100),
    appVersion: __APP_VERSION__,
    platform: 'miniapp',
    clientContext: { role: d.role ?? null, telegram: d.telegram },
  };
}

export function useSendFeedback() {
  const api = useApi();
  return useMutation({
    mutationFn: (d: FeedbackDraft) =>
      api.request<FeedbackResponse>('/feedback', { method: 'POST', body: feedbackBody(d) }),
  });
}

import { useEffect, useRef } from 'react';
import { api, ApiError } from '../api/client.js';

export const POLL_MS = 2000;

const retryMs = (e: ApiError): number => {
  const s = (e.details as { retryAfter?: number } | undefined)?.retryAfter;
  return s ? s * 1000 : POLL_MS;
};

/**
 * Bot tasdig'ini kutish (`/auth/telegram/poll`, ADR 0006 §6): 202 — kutilmoqda, 200 — sessiya.
 * 429 — kutish to'xtamaydi: `retryAfter`dan keyin davom etadi (`onError(null)` — matn o'chadi).
 * `challengeId` yo'q bo'lsa — hech narsa qilmaydi. Komponent yopilsa — to'xtaydi.
 */
export function useTelegramPoll(
  challengeId: string | undefined,
  onDone: (accessToken: string) => void,
  onError?: (e: unknown) => void,
): void {
  const done = useRef(onDone);
  done.current = onDone;
  const fail = useRef(onError);
  fail.current = onError;
  useEffect(() => {
    if (!challengeId) return;
    let stop = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const tick = async () => {
      try {
        const r = await api.request<{ accessToken?: string }>('/auth/telegram/poll', {
          method: 'POST',
          body: { challengeId },
        });
        if (stop) return;
        fail.current?.(null);
        if (r.accessToken) return done.current(r.accessToken);
        timer = setTimeout(() => void tick(), POLL_MS);
      } catch (e) {
        if (stop) return;
        fail.current?.(e);
        if (e instanceof ApiError && e.status === 429) {
          timer = setTimeout(() => void tick(), retryMs(e));
        }
      }
    };
    // Darhol emas: ikki marta mount'da (StrictMode) bekor bo'lgan so'rov bir martalik natijani yemasin.
    timer = setTimeout(() => void tick(), 0);
    return () => {
      stop = true;
      clearTimeout(timer);
    };
  }, [challengeId]);
}

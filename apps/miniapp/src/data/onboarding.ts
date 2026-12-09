import type { BotJoinResult, TelegramOnboardResult, TelegramOnboardStatus } from '@lg/contracts';
import { useWebApp } from '@lg/ui-tg';
import { useApi } from './deps.js';

/** C-03 (Q-111, T-229): Mini App ichida bog'lanish — bot bilan bir xil oqim. */
export function useOnboard() {
  const api = useApi();
  const { initData } = useWebApp();
  return {
    /** Ochilganda: avval yuborilgan so'rov holati. */
    status: () =>
      api.request<TelegramOnboardStatus>('/auth/telegram/status', {
        method: 'POST',
        body: { initData },
        retry: false,
      }),
    /** Xodim yoki bazadagi ota-ona — darhol; boshqasi `not_found` (soʻrov yaratilmaydi). */
    contact: (contact: string) =>
      api.request<TelegramOnboardResult>('/auth/telegram/contact', {
        method: 'POST',
        body: { initData, contact, createRequest: false },
        retry: false,
      }),
    /** T-229: havolasiz kelgan — oʻquvchi: imzolangan kontakt yoki qoʻlda yozilgan raqam. */
    join: (fullName: string, by: { contact: string } | { phone: string }) =>
      api.request<BotJoinResult>('/auth/telegram/join', {
        method: 'POST',
        body: { initData, fullName, ...by },
        retry: false,
      }),
  };
}

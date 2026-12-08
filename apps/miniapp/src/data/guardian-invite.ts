import type { GuardianInviteResult } from '@lg/contracts';
import { miniappMessages as t } from '@lg/i18n';
import { useWebApp } from '@lg/ui-tg';
import { useMutation } from '@tanstack/react-query';
import { useApi } from './deps.js';

/** Telegram ulashish oynasi: kontakt tanlanadi, havola matn bilan yuboriladi. */
export const inviteShareUrl = (url: string): string =>
  `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(t.guardianInvite.shareText)}`;

/**
 * T-222: ota-ona taklif havolasini yaratib, Telegram ulashish oynasini ochadi. Havola
 * `data.url`da ham qoladi — nusxa olish uchun (ulashish oynasi yopilsa ham).
 */
export function useGuardianInvite(studentId: string) {
  const api = useApi();
  const wa = useWebApp();
  return useMutation({
    mutationFn: () =>
      api.request<GuardianInviteResult>(`/students/${studentId}/guardian-invite`, {
        method: 'POST',
      }),
    onSuccess: (r) => {
      const share = inviteShareUrl(r.url);
      if (wa.openTelegramLink) wa.openTelegramLink(share);
      else wa.openLink(share);
    },
  });
}

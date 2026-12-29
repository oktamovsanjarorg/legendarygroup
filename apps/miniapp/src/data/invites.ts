import type {
  GroupInvite,
  GuardianInviteResult,
  SendInviteSheetRequest,
  SendInviteSheetResult,
  StudentInviteResult,
} from '@lg/contracts';
import { miniappMessages as t } from '@lg/i18n';
import { ApiError } from '@lg/ui-core';
import { useWebApp } from '@lg/ui-tg';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useApi } from './deps.js';

export type Audience = 'student' | 'guardian';

/** Telegram ulashish oynasi: kontakt tanlanadi, havola matn bilan yuboriladi. */
export const shareUrl = (url: string, text: string): string =>
  `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text)}`;

export const shareTextFor = (audience: Audience): string =>
  audience === 'guardian' ? t.guardianInvite.shareText : t.invites.share.student;

export function useShareLink() {
  const wa = useWebApp();
  return (url: string, text: string) => {
    const share = shareUrl(url, text);
    if (wa.openTelegramLink) wa.openTelegramLink(share);
    else wa.openLink(share);
  };
}

/** Oʻquvchining Telegrami ulangan — unga havola kerak emas. */
export const isLinked = (e: unknown): boolean =>
  e instanceof ApiError && e.code === 'STUDENT_TELEGRAM_LINKED';

let opened = 0;

/**
 * Oʻquvchi yoki ota-onasi uchun havola (T-222, T-558). Havola bir martalik: oyna har ochilganda
 * yangisi olinadi, ochiq turganda («Oʻzi»/«Ota-onasi» almashsa ham) — oʻsha qoladi.
 */
export function useStudentInvite(studentId: string, audience: Audience) {
  const api = useApi();
  const [visit] = useState(() => (opened += 1));
  const path = audience === 'guardian' ? 'guardian-invite' : 'self-invite';
  return useQuery({
    queryKey: ['invite', studentId, audience, visit],
    queryFn: () =>
      api.request<GuardianInviteResult | StudentInviteResult>(`/students/${studentId}/${path}`, {
        method: 'POST',
      }),
    staleTime: Infinity,
    retry: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
}

const groupKey = (groupId: string) => ['invite', 'group', groupId];

/** Guruh havolasi: hali yoʻq boʻlsa — darhol ochiladi; xodim oʻchirgan boʻlsa — oʻchiq turadi. */
export function useGroupInvite(groupId: string) {
  const api = useApi();
  const path = `/groups/${groupId}/invite`;
  return useQuery({
    queryKey: groupKey(groupId),
    queryFn: async () => {
      const now = await api.request<GroupInvite>(path);
      return now.status === 'none'
        ? api.request<GroupInvite>(path, { method: 'POST', body: {} })
        : now;
    },
    retry: false,
  });
}

/** `open` — yangisini ochish, `replace` — almashtirish, `disable` — oʻchirish. */
export function useChangeGroupInvite(groupId: string) {
  const api = useApi();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (kind: 'open' | 'replace' | 'disable') =>
      api.request<GroupInvite>(
        `/groups/${groupId}/invite`,
        kind === 'disable'
          ? { method: 'DELETE' }
          : { method: 'POST', body: { replace: kind === 'replace' } },
      ),
    onSuccess: (r) => qc.setQueryData(groupKey(groupId), r),
  });
}

/** Chop etish: tayyor varaq (PDF) xodimning bot chatiga. */
export function useSendInviteSheet() {
  const api = useApi();
  return useMutation({
    mutationFn: (body: SendInviteSheetRequest) =>
      api.request<SendInviteSheetResult>('/invite-sheets/send', { method: 'POST', body }),
  });
}

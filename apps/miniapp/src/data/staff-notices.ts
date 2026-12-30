import type { NoticeAudience, NoticeSettings, NoticeType } from '@lg/contracts';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useApi } from './deps.js';
import { type Settings, SETTINGS_KEY } from './staff-settings.js';

export type NoticePatch =
  | { audience: NoticeAudience; type: NoticeType; on: boolean }
  | { weeklyReportDay: number; previous: number };

const MUTATION = ['staff', 'settings', 'notices'] as const;

const bodyOf = (p: NoticePatch): Partial<NoticeSettings> =>
  'audience' in p ? { [p.audience]: { [p.type]: p.on } } : { weeklyReportDay: p.weeklyReportDay };

const inverse = (p: NoticePatch): NoticePatch =>
  'audience' in p
    ? { ...p, on: !p.on }
    : { weeklyReportDay: p.previous, previous: p.weeklyReportDay };

export function applyNotice(s: Settings, p: NoticePatch): Settings {
  const n = s.notices;
  return {
    ...s,
    notices:
      'audience' in p
        ? { ...n, [p.audience]: { ...n[p.audience], [p.type]: p.on } }
        : { ...n, weeklyReportDay: p.weeklyReportDay },
  };
}

/**
 * Bitta tugma — bitta kalit, darhol saqlanadi: ekranda oldindan koʻrinadi, xato yoki internetsiz —
 * faqat shu tugma orqaga qaytadi. Ketma-ket bosilganlar navbat bilan ketadi (`scope`).
 */
export function useSaveNotice() {
  const api = useApi();
  const qc = useQueryClient();
  const put = (p: NoticePatch) =>
    qc.setQueryData<Settings>(SETTINGS_KEY, (s) => s && applyNotice(s, p));
  return useMutation({
    mutationKey: MUTATION,
    scope: { id: MUTATION.join('.') },
    networkMode: 'always',
    mutationFn: (p: NoticePatch) =>
      api.request<Settings>('/settings', { method: 'PATCH', body: { notices: bodyOf(p) } }),
    onMutate: async (p) => {
      await qc.cancelQueries({ queryKey: SETTINGS_KEY });
      put(p);
    },
    onError: (_e, p) => put(inverse(p)),
    onSettled: () => {
      // Navbatda yana oʻzgarish boʻlsa, server javobi uni ekrandan oʻchirib qoʻymasin.
      if (qc.isMutating({ mutationKey: MUTATION }) === 1)
        void qc.invalidateQueries({ queryKey: SETTINGS_KEY });
    },
  });
}

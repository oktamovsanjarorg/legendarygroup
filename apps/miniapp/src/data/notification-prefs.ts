import type { NotificationPreference, NotificationType } from '@lg/contracts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useApi } from './deps.js';

const KEY = ['notifications', 'preferences'] as const;

/** C-04 bildirishnoma sozlamalari (FR-RPT-4): server rolga qarab turlarni beradi. */
export function useNotificationPrefs() {
  const api = useApi();
  return useQuery({
    queryKey: KEY,
    queryFn: () => api.request<NotificationPreference[]>('/notifications/preferences'),
  });
}

/** Bitta tur yoqiladi/o'chiriladi; javob — yangilangan to'liq ro'yxat. */
export function useToggleNotification() {
  const api = useApi();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ type, enabled }: { type: NotificationType; enabled: boolean }) =>
      api.request<NotificationPreference[]>('/notifications/preferences', {
        method: 'PATCH',
        body: { preferences: { [type]: enabled } },
      }),
    onSuccess: (prefs) => qc.setQueryData(KEY, prefs),
  });
}

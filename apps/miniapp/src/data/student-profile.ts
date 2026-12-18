import type {
  NotificationPreference,
  NotificationType,
  StudentDetail,
  StudentGuardian,
} from '@lg/contracts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useApi } from './deps.js';

const PREFS_KEY = ['notifications', 'preferences'] as const;

/** T-265: oʻquvchining ota-onalari (`GET /students/:id` — oʻquvchiga telefon koʻrinmaydi). */
export function useStudentGuardians(studentId: string) {
  const api = useApi();
  return useQuery({
    queryKey: ['student', 'guardians', studentId],
    queryFn: async (): Promise<StudentGuardian[]> =>
      (await api.request<StudentDetail>(`/students/${studentId}`)).guardians,
  });
}

/** T-265: oʻz bildirishnoma sozlamalari (server rolga qarab turlarni tanlaydi). */
export function useNotificationPrefs(enabled: boolean) {
  const api = useApi();
  return useQuery({
    enabled,
    queryKey: PREFS_KEY,
    queryFn: () => api.request<NotificationPreference[]>('/notifications/preferences'),
  });
}

/** Bitta turni yoqish/oʻchirish — optimistik; xato boʻlsa avvalgi holat qaytadi. */
export function useToggleNotificationPref() {
  const api = useApi();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: { type: NotificationType; enabled: boolean }) =>
      api.request<NotificationPreference[]>('/notifications/preferences', {
        method: 'PATCH',
        body: { preferences: { [v.type]: v.enabled } },
      }),
    onMutate: async (v) => {
      await qc.cancelQueries({ queryKey: PREFS_KEY });
      const prev = qc.getQueryData<NotificationPreference[]>(PREFS_KEY);
      qc.setQueryData<NotificationPreference[]>(PREFS_KEY, (list) =>
        list?.map((p) => (p.type === v.type ? { ...p, enabled: v.enabled } : p)),
      );
      return { prev };
    },
    onError: (_e, _v, ctx) => qc.setQueryData(PREFS_KEY, ctx?.prev),
    onSuccess: (list) => qc.setQueryData(PREFS_KEY, list),
  });
}

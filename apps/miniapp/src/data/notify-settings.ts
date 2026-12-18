import type {
  ChildNotificationSettings,
  UpdateChildNotificationSettingsRequest,
} from '@lg/contracts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useApi } from './deps.js';

const KEY = ['guardian', 'notification-settings'] as const;
const URL = '/guardian/notification-settings';

/** T-266 (C-04): farzand boʻyicha xabarlar va haftalik hisobot kuni. */
export function useNotifySettings() {
  const api = useApi();
  return useQuery({ queryKey: KEY, queryFn: () => api.request<ChildNotificationSettings>(URL) });
}

/** Har oʻzgarish darhol saqlanadi; javob (yangi holat) keshga yoziladi. */
export function useSaveNotifySettings() {
  const api = useApi();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: UpdateChildNotificationSettingsRequest) =>
      api.request<ChildNotificationSettings>(URL, { method: 'PATCH', body }),
    onSuccess: (data) => qc.setQueryData(KEY, data),
  });
}

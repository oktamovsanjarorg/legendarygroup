import type { BotBlockedList } from '@lg/contracts';
import { useQuery } from '@tanstack/react-query';
import { useApi } from './deps.js';

/** T-523: botni bloklagan ota-ona va oʻquvchilar (faqat direktor/admin — `student.manage`). */
export function useBotBlocked(enabled = true) {
  const api = useApi();
  return useQuery({
    queryKey: ['staff', 'bot-blocked'],
    queryFn: () => api.request<BotBlockedList>('/bot-blocks'),
    enabled,
  });
}

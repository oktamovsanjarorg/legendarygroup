import type { TodoCounts } from './staff-todo.js';
import { useOldUnmarked } from './staff-attendance.js';
import { useChatWaiting } from './chat.js';
import { useJoinRequests } from './staff-joins.js';
import { useLeads } from './staff-leads.js';
import { useLinkRequests } from './staff-links.js';

/**
 * T-527: «Kutayotgan ishlar» uchun dashboard'dan tashqari sonlar (kalitlar «Qabul» bloki va
 * davomat ekrani bilan bir xil — qoʻshimcha soʻrov yoʻq). `ready` — hammasi kelgan: shundagina
 * «Hammasi joyida» deyish mumkin.
 */
export function useHomeCounts(
  today: string,
  can: (permission: string) => boolean,
): { counts: TodoCounts; ready: boolean } {
  const student = can('student.manage');
  const joins = useJoinRequests(student);
  const links = useLinkRequests(student);
  const leads = useLeads('new', '', can('lead.manage'));
  const old = useOldUnmarked(today, can('attendance.edit_past'));
  const chat = useChatWaiting(can('chat.handle'));
  return {
    counts: {
      joins: joins.data?.length ?? 0,
      links: links.data?.length ?? 0,
      leads: leads.data?.length ?? 0,
      oldUnmarked: old.data?.length ?? 0,
      chatWaiting: chat.data ?? 0,
    },
    // Oʻchirilgan soʻrov (ruxsat yoʻq) — `idle`, kutilmaydi.
    ready: [joins, links, leads, old, chat].every((q) => q.isSuccess || q.fetchStatus === 'idle'),
  };
}

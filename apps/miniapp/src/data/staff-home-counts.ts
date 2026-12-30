import type { TodoCounts } from './staff-todo.js';
import { useOldUnmarked } from './staff-attendance.js';
import { useChatWaiting } from './chat.js';
import { useJoinRequests } from './staff-joins.js';
import { useLeads } from './staff-leads.js';
import { useLinkRequests } from './staff-links.js';
import { useApprovals } from './staff.js';

/** Bitta soʻrov — qatorda nima va kim soʻragani yoziladi; koʻp boʻlsa — faqat soni. */
function useOnlyApproval(count: number) {
  const list = useApprovals(count === 1).data;
  return count === 1 && list?.length === 1 ? list[0] : undefined;
}

/**
 * T-527: «Eʼtibor kerak» uchun dashboard'dan tashqari sonlar (kalitlar «Qabul» bloki va
 * davomat ekrani bilan bir xil — qoʻshimcha soʻrov yoʻq). `ready` — hammasi kelgan: shundagina
 * «Hammasi joyida» deyish mumkin.
 */
export function useHomeCounts(
  today: string,
  can: (permission: string) => boolean,
  approvals = 0,
): { counts: TodoCounts; ready: boolean } {
  const student = can('student.manage');
  const joins = useJoinRequests(student);
  const links = useLinkRequests(student);
  const leads = useLeads('new', '', can('lead.manage'));
  const old = useOldUnmarked(today, can('attendance.edit_past'));
  const chat = useChatWaiting(can('chat.handle'));
  const approval = useOnlyApproval(approvals);
  return {
    counts: {
      joins: joins.data?.length ?? 0,
      links: links.data?.map((r) => r.fullName) ?? [],
      approval,
      leads: leads.data?.length ?? 0,
      oldUnmarked: old.data ?? [],
      chatWaiting: chat.data ?? 0,
    },
    // Oʻchirilgan soʻrov (ruxsat yoʻq) — `idle`, kutilmaydi.
    ready: [joins, links, leads, old, chat].every((q) => q.isSuccess || q.fetchStatus === 'idle'),
  };
}

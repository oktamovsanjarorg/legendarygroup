import type { MeResult } from '@lg/contracts';
import { useChatWaiting } from './chat.js';
import { useStaffKpi } from './staff.js';
import { useJoinRequests } from './staff-joins.js';
import { useLeads } from './staff-leads.js';
import { useLinkRequests } from './staff-links.js';
import type { StaffMenuKey } from './staff-menu.js';

export type MenuCounts = Partial<Record<StaffMenuKey, number | undefined>>;

/** Menyudagi sonlar: nechta ish kutyapti. Kalitlar «Bugun» bilan bir xil — ortiqcha soʻrov yoʻq. */
export function useMenuCounts(me: MeResult, enabled = true): MenuCounts {
  const can = (p: string) => enabled && me.permissions.includes(p);
  const kpi = useStaffKpi(can('approval.decide'), enabled);
  const chat = useChatWaiting(can('chat.handle'));
  const joins = useJoinRequests(can('student.manage'));
  const links = useLinkRequests(can('student.manage'));
  const leads = useLeads('new', '', can('lead.manage'));
  return {
    queue: can('payment.review') ? kpi.data?.queue : undefined,
    approvals: kpi.data?.approvals,
    chat: chat.data,
    joinRequests: joins.data?.length,
    linkRequests: links.data?.length,
    leads: leads.data?.length,
  };
}

/** «Bugun» tabidagi son: javob kutayotgan soʻrovlar va xabarlar (T-572). */
export const waitingCount = (c: MenuCounts): number =>
  (c.queue ?? 0) + (c.approvals ?? 0) + (c.linkRequests ?? 0) + (c.chat ?? 0);

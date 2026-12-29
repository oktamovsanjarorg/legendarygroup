import type { MeResult } from '@lg/contracts';
import { useChatWaiting } from './chat.js';
import { useStaffKpi } from './staff.js';
import { useJoinRequests } from './staff-joins.js';
import { useLeads } from './staff-leads.js';
import { useLinkRequests } from './staff-links.js';
import type { StaffMenuKey } from './staff-menu.js';

/** Menyudagi sonlar: nechta ish kutyapti. Kalitlar «Bugun» bilan bir xil — ortiqcha soʻrov yoʻq. */
export function useMenuCounts(me: MeResult): Partial<Record<StaffMenuKey, number | undefined>> {
  const can = (p: string) => me.permissions.includes(p);
  const kpi = useStaffKpi(me.activeRole === 'director');
  const chat = useChatWaiting(can('chat.handle'));
  const joins = useJoinRequests(can('student.manage'));
  const links = useLinkRequests(can('student.manage'));
  const leads = useLeads('new', '', can('lead.manage'));
  return {
    queue: kpi.data?.queue,
    approvals: kpi.data?.approvals,
    chat: chat.data,
    joinRequests: joins.data?.length,
    linkRequests: links.data?.length,
    leads: leads.data?.length,
  };
}

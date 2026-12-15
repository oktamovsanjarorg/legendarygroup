import { miniappMessages as t } from '@lg/i18n';
import type { SideNavGroup, SideNavItem, TabItem } from '@lg/ui-tg';
import { useStaffKpi } from './data/staff.js';
import {
  DAILY_KEYS,
  HOME_SECTION,
  INNER_PATHS,
  type StaffMenuItem,
  type StaffMenuKey,
  staffMenuFor,
} from './data/staff-menu.js';
import { useChatWaiting } from './data/chat.js';
import { STAFF_ICONS, TAB_TONES, toneOf } from './screens/staff/menu-icons.js';
import { useMe } from './session/session.js';
import { tabsFor } from './tabs.js';

const isStaff = (role: string) => role === 'admin' || role === 'director';

/**
 * Navigatsiya modeli (Q-113): pastki tablar va keng ekran yon paneli bir manbadan.
 * «Bugun» son belgisi — kutayotgan ishlar (chek navbati + Director so'rovlari).
 */
export function useNavModel(): {
  tabs: readonly TabItem[];
  side: readonly SideNavGroup[];
  /** Telefondagi «☰» paneli: AI yordamchi ham shu yerda (yuqori panel yoʻq). */
  phoneSide: readonly SideNavGroup[];
} {
  const me = useMe();
  const staff = isStaff(me.activeRole);
  const kpi = useStaffKpi(me.activeRole === 'director', staff);
  const chat = useChatWaiting(staff && me.permissions.includes('chat.handle'));
  const tabs = tabsFor(me.activeRole, me.permissions);
  const counts: Partial<Record<StaffMenuKey, number>> = {
    queue: kpi.data?.queue,
    approvals: kpi.data?.approvals,
    chat: chat.data,
  };
  const waiting = (counts.queue ?? 0) + (counts.approvals ?? 0) + (counts.chat ?? 0);
  const withBadge = tabs.map((x) =>
    x.to === '/' && staff && waiting > 0 ? { ...x, badge: waiting } : x,
  );
  if (!staff) {
    const side = [{ key: 'main', items: withBadge }];
    return { tabs: withBadge, side, phoneSide: side };
  }
  return {
    tabs: withBadge,
    side: staffSide(withBadge, me.permissions, counts, ['/staff/assistant']),
    phoneSide: staffSide(withBadge, me.permissions, counts, []),
  };
}

/** Yon panel (T-246): kunlik ishlar doim ochiq, qolgani — ma'no bo'yicha yig'iladigan bo'limlarda. */
function staffSide(
  tabs: readonly TabItem[],
  permissions: readonly string[],
  counts: Partial<Record<StaffMenuKey, number>>,
  hidden: readonly string[],
): SideNavGroup[] {
  const item = (i: StaffMenuItem): SideNavItem => ({
    to: i.to,
    label: t.staffMore.items[i.key],
    icon: STAFF_ICONS[i.key],
    badge: counts[i.key] || undefined,
    inner: INNER_PATHS[i.key],
    tone: toneOf(i.key),
  });
  // AI yordamchi kompyuterda doim yuqori panelda — u yerda takrorlanmaydi (`hidden`).
  // «Qabul» — «Bugun» sahifasida (HOME_SECTION), yon panelda alohida boʻlim emas.
  const groups = staffMenuFor(permissions, hidden).filter((g) => g.section !== HOME_SECTION);
  const all = groups.flatMap((g) => g.items);
  const daily = DAILY_KEYS.flatMap((key) => all.filter((i) => i.key === key));
  const first = tabs
    .filter((x) => x.to === '/' || x.to === '/staff/search')
    .map((x) => ({
      ...x,
      tone: TAB_TONES[x.to],
      ...(x.to === '/' ? {} : { inner: INNER_PATHS.students }),
    }));
  const rest = groups
    .map((g) => ({
      key: g.section,
      title: t.staffMore.sections[g.section],
      items: g.items.filter((i) => !daily.includes(i)).map(item),
    }))
    .filter((g) => g.items.length > 0);
  return [{ key: 'main', items: [...first, ...daily.map(item)] }, ...rest];
}

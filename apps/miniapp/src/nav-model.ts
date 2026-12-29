import { miniappMessages as t } from '@lg/i18n';
import type { IconTone, SideNavGroup, SideNavItem, TabItem } from '@lg/ui-tg';
import { useStaffKpi } from './data/staff.js';
import {
  INNER_PATHS,
  type MoreGroupKey,
  type StaffMenuItem,
  type StaffMenuKey,
  staffMenuFor,
} from './data/staff-menu.js';
import { useChatWaiting } from './data/chat.js';
import { STAFF_ICONS, TAB_TONES, toneOf } from './screens/staff/menu-icons.js';
import { useMe } from './session/session.js';
import { insideOf } from './phone-nav.js';
import { tabsFor } from './tabs.js';

const isStaff = (role: string) => role === 'admin' || role === 'director';

/**
 * Navigatsiya modeli (Q-113): pastki tablar va keng ekran yon paneli bir manbadan.
 * «Bugun» son belgisi — kutayotgan ishlar (chek navbati + Director so'rovlari).
 */
export function useNavModel(): {
  tabs: readonly TabItem[];
  side: readonly SideNavGroup[];
} {
  const me = useMe();
  const staff = isStaff(me.activeRole);
  const kpi = useStaffKpi(me.activeRole === 'director', staff);
  const teacher = me.activeRole === 'teacher';
  const chat = useChatWaiting(
    me.permissions.includes(staff ? 'chat.handle' : 'chat.handle_own') && (staff || teacher),
  );
  const tabs = tabsFor(me.activeRole, me.permissions);
  const counts: Partial<Record<StaffMenuKey, number>> = {
    queue: kpi.data?.queue,
    approvals: kpi.data?.approvals,
    chat: chat.data,
  };
  const waiting = (counts.queue ?? 0) + (counts.approvals ?? 0) + (counts.chat ?? 0);
  // Ustozda kutayotgan xabarlar soni — «Yana»da: suhbatlar oʻsha yerda ochiladi (T-557).
  const badgeAt = staff ? '/' : '/profile';
  const withBadge = tabs.map((x) =>
    x.to === badgeAt && waiting > 0 ? { ...x, badge: waiting } : x,
  );
  return {
    tabs: withBadge,
    side: staff
      ? staffSide(withBadge, me.permissions, counts)
      : [
          {
            key: 'main',
            items: teacher
              ? teacherSide(tabs, me.permissions, chat.data)
              : tabs.map((x) => ({ ...x, inner: insideOf(x.to) })),
          },
        ],
  };
}

/** Ranglar telefondagi «Yana» bilan bir xil. */
const TEACHER_TONES: Readonly<Record<string, IconTone>> = {
  '/': 'rose',
  '/attendance': 'blue',
  '/groups': 'violet',
  '/tests': 'indigo',
  '/staff/chat': 'blue',
  '/pick/announce': 'amber',
  '/schedule': 'violet',
  '/results/overview': 'teal',
  '/payroll': 'green',
};

/** Ustoz kompyuterda: tablar va «Yana» bandlari bitta roʻyxatda (sozlamalar — pastda, ism yonida). */
function teacherSide(
  tabs: readonly TabItem[],
  permissions: readonly string[],
  chat: number | undefined,
): SideNavItem[] {
  const more = [
    {
      permission: 'chat.handle_own',
      to: '/staff/chat',
      label: t.chat.title,
      icon: STAFF_ICONS.chat,
      badge: chat || undefined,
    },
    {
      permission: 'announcement.send',
      to: '/pick/announce',
      label: t.payroll.announce,
      icon: STAFF_ICONS.announcements,
    },
    {
      permission: 'group.view',
      to: '/schedule',
      label: t.teacherMore.schedule,
      icon: STAFF_ICONS.calendar,
    },
    {
      permission: 'group.view',
      to: '/results/overview',
      label: t.teacherMore.results,
      icon: STAFF_ICONS.results,
      inner: ['/results'],
    },
    {
      permission: 'payroll.view_own',
      to: '/payroll',
      label: t.teacherMore.payroll,
      icon: STAFF_ICONS.payroll,
    },
  ];
  return [
    ...tabs
      .filter((x) => x.to !== '/profile')
      .map((x) => ({ ...x, tone: TEACHER_TONES[x.to], inner: insideOf(x.to) })),
    ...more
      .filter((x) => permissions.includes(x.permission))
      .map(({ permission: _, ...item }): SideNavItem => ({
        ...item,
        tone: TEACHER_TONES[item.to],
      })),
  ];
}

/** Kompyuterda AI yordamchi doim yuqori panelda — yon menyuda takrorlanmaydi. */
const DESK_HIDDEN: readonly StaffMenuKey[] = ['assistant'];

/** Kompyuter yon menyusidagi tablar («Yana» yoʻq: uning bandlari shu yerda ochiq turadi). */
const sideTabs = (tabs: readonly TabItem[], permissions: readonly string[]): SideNavItem[] =>
  tabs
    // Foydasiz «Moliya» — faqat havolalar, ular «Pul» guruhida bor.
    .filter((x) => x.to !== '/staff/finance' || permissions.includes('finance.view'))
    .filter((x) => x.to in TAB_TONES)
    .map((x) => ({ ...x, tone: TAB_TONES[x.to], inner: TAB_INNER[x.to] }));

const TAB_INNER: Readonly<Record<string, readonly string[] | undefined>> = {
  '/staff/search': INNER_PATHS.students,
  '/staff/finance': INNER_PATHS.finance,
};

/**
 * Yon menyu (T-246, T-545): tartibi telefondagidek — tablar, «Yana» bandlari, pul, oxirida yigʻiq
 * «Boshqa imkoniyatlar».
 */
function staffSide(
  tabs: readonly TabItem[],
  permissions: readonly string[],
  counts: Partial<Record<StaffMenuKey, number>>,
): SideNavGroup[] {
  const item = (i: StaffMenuItem): SideNavItem => ({
    to: i.to,
    label: t.staffMore.items[i.key],
    icon: STAFF_ICONS[i.key],
    badge: counts[i.key] || undefined,
    inner: INNER_PATHS[i.key],
    tone: toneOf(i.key),
  });
  const menu = staffMenuFor(permissions);
  const group = (key: MoreGroupKey) =>
    (menu.more.find((g) => g.key === key)?.items ?? []).map(item);
  const money = menu.money.map(item);
  const other = menu.other.flatMap((g) => g.items).filter((i) => !DESK_HIDDEN.includes(i.key));
  // «Toʻlovlar» — kundalik ish, yigʻiladigan guruhga kirmaydi.
  const pay = money.filter((i) => i.to === '/staff/pay');
  return [
    { key: 'main', items: [...sideTabs(tabs, permissions), ...group('inbox'), ...pay] },
    { key: 'study', title: t.sideMenu.study, items: group('study') },
    { key: 'money', title: t.sideMenu.money, items: money.filter((i) => !pay.includes(i)) },
    { key: 'center', title: t.sideMenu.center, items: group('center') },
    { key: 'other', title: t.sideMenu.other, items: other.map(item) },
  ].filter((g) => g.items.length > 0);
}

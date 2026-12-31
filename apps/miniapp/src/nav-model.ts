import { miniappMessages as t } from '@lg/i18n';
import type { IconTone, SideNavGroup, SideNavItem, TabItem } from '@lg/ui-tg';
import {
  INNER_PATHS,
  type MoreGroupKey,
  type StaffMenuItem,
  type StaffMenuKey,
  permittedItems,
  staffMenuFor,
} from './data/staff-menu.js';
import { useChatWaiting } from './data/chat.js';
import { type MenuCounts, useMenuCounts, waitingCount } from './data/menu-counts.js';
import { STAFF_ICONS, TAB_TONES, toneOf } from './screens/staff/menu-icons.js';
import { useMe } from './session/session.js';
import { insideOf } from './phone-nav.js';
import { tabsFor } from './tabs.js';

const isStaff = (role: string) => role === 'admin' || role === 'director';

/**
 * Navigatsiya modeli (Q-113): pastki tablar va keng ekran yon paneli bir manbadan.
 * «Bugun» son belgisi — kutayotgan ishlar: cheklar, tasdiqlash va bog'lanish so'rovlari, xabarlar.
 */
export function useNavModel(): {
  tabs: readonly TabItem[];
  side: readonly SideNavGroup[];
  /** Yon menyuda yoʻq, lekin qidiruvda topiladigan bandlar. */
  hidden: readonly SideNavItem[];
} {
  const me = useMe();
  const staff = isStaff(me.activeRole);
  const teacher = me.activeRole === 'teacher';
  const ownChat = useChatWaiting(teacher && me.permissions.includes('chat.handle_own'));
  const tabs = tabsFor(me.activeRole, me.permissions);
  const counts = useMenuCounts(me, staff);
  const waiting = staff ? waitingCount(counts) : (ownChat.data ?? 0);
  // Ustozda kutayotgan xabarlar soni — «Yana»da: suhbatlar oʻsha yerda ochiladi (T-557).
  const badgeAt = staff ? '/' : '/profile';
  const withBadge = tabs.map((x) =>
    x.to === badgeAt && waiting > 0 ? { ...x, badge: waiting } : x,
  );
  const side = staff ? staffSide(withBadge, me.permissions, counts) : null;
  return {
    tabs: withBadge,
    hidden: side ? hiddenItems(side, me.permissions) : [],
    side: side ?? [
      {
        key: 'main',
        items: teacher
          ? teacherSide(tabs, me.permissions, ownChat.data)
          : tabs.map((x) => ({ ...x, tone: FAMILY_TONES[x.to], inner: insideOf(x.to) })),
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

/** Oʻquvchi va ota-ona menyusi ham rangli (11-ux §4.12). */
const FAMILY_TONES: Readonly<Record<string, IconTone>> = {
  '/': 'rose',
  '/tests': 'violet',
  '/results': 'teal',
  '/profile': 'green',
  '/payments': 'green',
  '/settings': 'slate',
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
  '/': insideOf('/'),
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
  counts: MenuCounts,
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
  const other = menu.other.flat().filter((i) => !DESK_HIDDEN.includes(i.key));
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

/** Boshqa sahifa ichidagi bandlar — kompyuter qidiruvi (Ctrl K) ularni ham topsin. */
function hiddenItems(side: readonly SideNavGroup[], permissions: readonly string[]): SideNavItem[] {
  const shown = new Set(side.flatMap((g) => g.items.map((i) => i.to)));
  return permittedItems(permissions)
    .filter((i) => !shown.has(i.to))
    .map((i) => ({ to: i.to, label: t.staffMore.items[i.key], icon: STAFF_ICONS[i.key] }));
}

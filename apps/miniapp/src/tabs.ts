import type { RoleCode } from '@lg/contracts';
import { miniappMessages as t } from '@lg/i18n';
import type { TabItem } from '@lg/ui-tg';
import {
  BarChart3,
  CalendarCheck,
  ChartLine,
  ClipboardCheck,
  Ellipsis,
  House,
  Menu,
  UserCheck,
  UserRound,
  Users,
  Wallet,
} from 'lucide-react';
import { MONEY_PERMISSIONS } from './data/staff-menu.js';

/**
 * Ustoz (T-557, Sanjar 2026-12-29): kundalik toʻrtta ish va «Yana». Guruhlar — «Oʻquvchilar» ichida,
 * jadval, xabarlar va oylik — «Yana»da. Test berish uchun guruhga kirish shart emas (T-535).
 */
const TEACHER_TABS: readonly TabItem[] = [
  { screen: 'MT-01', to: '/', label: t.tabs.today, icon: CalendarCheck },
  { screen: 'MT-17', to: '/attendance', label: t.tabs.attendance, icon: UserCheck },
  { screen: 'MT-04', to: '/groups', label: t.tabs.students, icon: Users },
  { screen: 'MT-07', to: '/tests', label: t.tabs.tests, icon: ClipboardCheck },
  { screen: 'MT-11', to: '/profile', label: t.tabs.more, icon: Menu },
];

/** 42-band (Sanjar): ota-onada tab yoʻq — bitta ekran. Roʻyxat saqlanadi (yoʻllar ishlaydi). */
export const GUARDIAN_TABS: readonly RoleTab[] = [
  { screen: 'MG-01', to: '/', label: t.gtabs.home, icon: House },
  { screen: 'MG-03', to: '/results', label: t.gtabs.results, icon: BarChart3 },
  // Xodim ota-ona panelini koʻrganda moliyasiz (ustoz) — toʻlovlar yoʻq (skd T-373 kabi).
  {
    screen: 'MG-04',
    to: '/payments',
    label: t.gtabs.payments,
    icon: Wallet,
    permission: 'billing.view',
  },
  { screen: 'MG-08', to: '/more', label: t.gtabs.more, icon: Ellipsis },
];

/** Ruxsati bo'lmagan tab ko'rsatilmaydi; bir nechta ruxsat — bittasi yetadi. */
export type RoleTab = TabItem & { permission?: string | readonly string[] };

/** Davomat (T-246): xodim har kuni belgilaydi. AI yordamchi — menyuda va kompyuterda yuqorida. */
const ATTENDANCE_TAB: RoleTab = {
  screen: 'MS-13',
  to: '/staff/attendance',
  label: t.stabs.attendance,
  icon: UserCheck,
  permission: 'attendance.edit_past',
};

/**
 * Direktor va administrator bir xil (T-545, Sanjar 2026-12-29): kundalik to'rtta va «Yana».
 * Chek navbati va so'rovlar «Bugun»da kutayotgan ishlar sifatida (son belgisi bilan).
 */
const STAFF_TABS: readonly RoleTab[] = [
  { screen: 'MS-01', to: '/', label: t.stabs.today, icon: CalendarCheck },
  { screen: 'MS-04', to: '/staff/search', label: t.stabs.students, icon: Users },
  ATTENDANCE_TAB,
  {
    screen: 'MS-19',
    to: '/staff/finance',
    label: t.stabs.finance,
    icon: ChartLine,
    permission: MONEY_PERMISSIONS,
  },
  { screen: 'MS-06', to: '/staff/more', label: t.stabs.more, icon: Menu },
];

const STUDENT_TABS: readonly TabItem[] = [
  { screen: 'M-STU-01', to: '/', label: t.tabs.today, icon: CalendarCheck },
  // 40-band (Sanjar): «Jadval» oʻrniga «Testlar»; jadval — «Bugun»dagi «Haftani koʻrish» orqali.
  { screen: 'M-STU-06', to: '/tests', label: t.tabs.tests, icon: ClipboardCheck },
  { screen: 'M-STU-03', to: '/results', label: t.gtabs.results, icon: BarChart3 },
  { screen: 'M-STU-04', to: '/profile', label: t.tabs.profile, icon: UserRound },
];

/**
 * Pastki menyu rolga qarab (11-ux §2, Q-113): Ustoz — Bugun/Davomat/Oʻquvchilar/Testlar/Yana;
 * Ota-ona — Asosiy/Natijalar/To'lovlar/Ko'proq; Admin va Director — Bugun/O'quvchilar/Davomat/Moliya/Yana;
 * O'quvchi — Bugun/Testlar/Natijalar/Profil.
 */
export const TABS: Readonly<Record<RoleCode, readonly RoleTab[]>> = {
  director: STAFF_TABS,
  admin: STAFF_TABS,
  teacher: TEACHER_TABS,
  guardian: [],
  student: STUDENT_TABS,
};

export const tabsFor = (
  role: RoleCode,
  permissions: readonly string[] = [],
  table: Readonly<Record<RoleCode, readonly RoleTab[]>> = TABS,
): readonly RoleTab[] => {
  const list = (table[role] ?? []).filter(
    (x) => !x.permission || [x.permission].flat().some((p) => permissions.includes(p)),
  );
  return list.length >= 2 ? list : [];
};

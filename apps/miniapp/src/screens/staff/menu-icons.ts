import {
  Ban,
  Banknote,
  BookOpen,
  CalendarDays,
  ChartLine,
  CircleAlert,
  CircleHelp,
  ClipboardCheck,
  DoorOpen,
  Eye,
  FileChartColumn,
  GraduationCap,
  HandCoins,
  IdCard,
  Link2,
  ListChecks,
  type LucideIcon,
  MailWarning,
  Megaphone,
  MessageCircle,
  MonitorSmartphone,
  PartyPopper,
  Percent,
  Receipt,
  ReceiptText,
  School,
  ScrollText,
  Settings,
  ShoppingCart,
  Sparkles,
  TrendingUp,
  UserCheck,
  UserPlus,
  UserRoundPlus,
  UserSearch,
  Wallet,
} from 'lucide-react';
import type { IconTone } from '@lg/ui-tg';
import { STAFF_MENU, type StaffMenuKey, type StaffSection } from '../../data/staff-menu.js';

/**
 * Bo'lim ranglari (egasi, 2026-12-15: Ona tilidagidek har bo'limning o'z xarakteri). Bir bo'lim
 * bandlari bir rangda — menyu, yon panel va «Bugun» plitkalarida bir xil.
 */
export const SECTION_TONES: Record<StaffSection, IconTone> = {
  admission: 'violet',
  lessons: 'blue',
  money: 'green',
  comms: 'amber',
  control: 'indigo',
  setup: 'slate',
  self: 'teal',
};

/** Tab yo'llari (menyuda yo'q): «Bugun» va «O'quvchilar». */
export const TAB_TONES: Readonly<Record<string, IconTone>> = {
  '/': 'rose',
  '/staff/search': 'violet',
};

/** Band rangi — u turgan bo'lim rangi. */
export const toneOf = (key: StaffMenuKey): IconTone => {
  const section = STAFF_MENU.find((i) => i.key === key)?.section;
  return section ? SECTION_TONES[section] : 'slate';
};

/** Xodim menyusi ikonkalari: «Menyu» ro'yxati va keng ekran yon paneli (Q-113). */
export const STAFF_ICONS: Record<StaffMenuKey, LucideIcon> = {
  newStudent: UserPlus,
  pay: Wallet,
  debtors: CircleAlert,
  payments: ReceiptText,
  discounts: Percent,
  queue: Receipt,
  approvals: ClipboardCheck,
  joinRequests: UserRoundPlus,
  leads: UserSearch,
  linkRequests: Link2,
  groups: School,
  calendar: CalendarDays,
  attendance: UserCheck,
  courses: BookOpen,
  rooms: DoorOpen,
  holidays: PartyPopper,
  chat: MessageCircle,
  announcements: Megaphone,
  undelivered: MailWarning,
  botBlocked: Ban,
  audit: ScrollText,
  cash: Banknote,
  addExpense: ShoppingCart,
  finance: ChartLine,
  payroll: HandCoins,
  results: GraduationCap,
  tests: ListChecks,
  reports: FileChartColumn,
  forecasts: TrendingUp,
  people: IdCard,
  settings: Settings,
  assistant: Sparkles,
  studentView: Eye,
  help: CircleHelp,
  sessions: MonitorSmartphone,
};

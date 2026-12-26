/**
 * MS-06 Koʻproq (11-ux §2, T-130): xodim rejimidagi ekranlar katalogi. Har band — ruxsat
 * (02 matritsa) va yoʻl; tabda turgan ekran Koʻproq'da takrorlanmaydi. Yangi ekran (T-131…T-143)
 * shu roʻyxatga qoʻshiladi — qurilmagan ekran koʻrsatilmaydi.
 */
export type StaffSection =
  'admission' | 'lessons' | 'money' | 'comms' | 'control' | 'setup' | 'self';
export type StaffMenuKey =
  | 'newStudent'
  | 'joinRequests'
  | 'leads'
  | 'linkRequests'
  | 'pay'
  | 'debtors'
  | 'payments'
  | 'discounts'
  | 'queue'
  | 'cash'
  | 'addExpense'
  | 'groups'
  | 'calendar'
  | 'attendance'
  | 'courses'
  | 'rooms'
  | 'holidays'
  | 'chat'
  | 'announcements'
  | 'undelivered'
  | 'botBlocked'
  | 'approvals'
  | 'finance'
  | 'payroll'
  | 'results'
  | 'tests'
  | 'reports'
  | 'forecasts'
  | 'people'
  | 'settings'
  | 'audit'
  | 'assistant'
  | 'studentView'
  | 'help'
  | 'sessions';

export interface StaffMenuItem {
  key: StaffMenuKey;
  section: StaffSection;
  /** `null` — har xodimga. */
  permission: string | null;
  to: string;
  /**
   * Xabarlar ichida turadi (egasi, 2026-12-14): `chat.handle` bor xodimga menyuda alohida qator
   * boʻlib chiqmaydi — Xabarlar ekranining yuqorisidan ochiladi. Ruxsat boʻlmasa — menyuda qoladi.
   */
  inChat?: true;
}

export const STAFF_SECTIONS: readonly StaffSection[] = [
  'lessons',
  'money',
  'comms',
  'control',
  'setup',
  'self',
  'admission',
];

export const STAFF_MENU: readonly StaffMenuItem[] = [
  { key: 'newStudent', section: 'admission', permission: 'student.manage', to: '/staff/new' },
  // «Qabul» bandlari «Bugun»da faqat ish kelganda chiqadi (T-530) — doimiy joyi menyuda
  {
    key: 'joinRequests',
    section: 'admission',
    permission: 'student.manage',
    to: '/staff/join-requests',
  },
  { key: 'leads', section: 'admission', permission: 'lead.manage', to: '/staff/leads' },
  {
    key: 'linkRequests',
    section: 'admission',
    permission: 'student.manage',
    to: '/staff/link-requests',
  },
  // «Kundalik» (Sanjar, 2026-12-15): har kungi ishlar — eng ko'p ishlatiladigani tepada
  {
    key: 'attendance',
    section: 'lessons',
    permission: 'attendance.edit_past',
    to: '/staff/attendance',
  },
  // `group.view` ustozda ham bor — xodim menyusi faqat Admin/Director tablari bilan ko'rinadi
  { key: 'groups', section: 'lessons', permission: 'group.view', to: '/staff/groups' },
  // T-214: davomat, uyga vazifa, testlar (T-227)
  { key: 'results', section: 'lessons', permission: 'group.view', to: '/staff/results' },
  // T-535: hamma guruhlar testlari va «Yangi test» (ustozda — pastki menyuda)
  { key: 'tests', section: 'lessons', permission: 'test.manage', to: '/tests' },
  { key: 'calendar', section: 'lessons', permission: 'lesson.manage', to: '/staff/calendar' },
  { key: 'pay', section: 'money', permission: 'payment.create', to: '/staff/pay' },
  // `billing.view` ota-onada ham bor — markaz ro'yxati faqat xodimga (web W-15 bilan bir xil)
  { key: 'debtors', section: 'money', permission: 'payment.review', to: '/staff/debtors' },
  { key: 'payments', section: 'money', permission: 'payment.review', to: '/staff/payments' },
  { key: 'queue', section: 'money', permission: 'payment.review', to: '/staff/queue' },
  { key: 'cash', section: 'money', permission: 'cash.close', to: '/staff/cash' },
  { key: 'addExpense', section: 'money', permission: 'expense.manage', to: '/staff/expenses/new' },
  { key: 'finance', section: 'money', permission: 'finance.view', to: '/staff/finance' },
  { key: 'payroll', section: 'money', permission: 'payroll.manage', to: '/staff/payroll' },
  // Kam ishlatiladi (egasi, 2026-12-14) — boʻlim oxirida
  { key: 'discounts', section: 'money', permission: 'discount.grant', to: '/staff/discounts' },
  // ADR 0012: «Murojaatlar» oʻrniga — ota-ona va oʻquvchi bilan yozishma
  { key: 'chat', section: 'comms', permission: 'chat.handle', to: '/staff/chat' },
  {
    key: 'announcements',
    section: 'comms',
    permission: 'announcement.send',
    to: '/staff/announcements',
    inChat: true,
  },
  {
    key: 'undelivered',
    section: 'comms',
    permission: 'student.manage',
    to: '/staff/undelivered',
    inChat: true,
  },
  {
    key: 'botBlocked',
    section: 'comms',
    permission: 'student.manage',
    to: '/staff/bot-blocked',
    inChat: true,
  },
  { key: 'approvals', section: 'control', permission: 'approval.decide', to: '/staff/approvals' },
  // `stats.operational` ustozda ham bor (scope bilan) — markaz hisobotlari faqat xodim menyusida
  { key: 'reports', section: 'control', permission: 'stats.operational', to: '/staff/reports' },
  { key: 'forecasts', section: 'control', permission: 'stats.operational', to: '/staff/forecasts' },
  { key: 'audit', section: 'control', permission: 'audit.view', to: '/staff/audit' },
  { key: 'people', section: 'setup', permission: 'staff.manage', to: '/staff/people' },
  // Kam o'zgaradigan sozlamalar (Sanjar, 2026-12-15): «Kundalik»dan — «Sozlash»ga
  { key: 'courses', section: 'setup', permission: 'course.manage', to: '/staff/courses' },
  { key: 'rooms', section: 'setup', permission: 'course.manage', to: '/staff/rooms' },
  { key: 'holidays', section: 'setup', permission: 'lesson.manage', to: '/staff/holidays' },
  { key: 'settings', section: 'setup', permission: 'settings.manage', to: '/staff/settings' },
  { key: 'assistant', section: 'self', permission: 'student.manage', to: '/staff/assistant' },
  { key: 'studentView', section: 'self', permission: 'student.view', to: '/staff/view' },
  { key: 'help', section: 'self', permission: null, to: '/staff/help' },
  { key: 'sessions', section: 'self', permission: null, to: '/staff/sessions' },
];

/**
 * Yon panelda «Bugun» va «Oʻquvchilar»dan keyin doim ochiq turadigan eng koʻp ishlar (T-246;
 * Sanjar, 2026-12-15: koʻp ishlatiladigani tepada, qolgani sarlavhali boʻlimlarda).
 */
export const DAILY_KEYS: readonly StaffMenuKey[] = ['chat', 'attendance', 'pay'];

/**
 * Menyuda doim koʻrinadigan bandlar (T-530): «Bugun» va «Oʻquvchilar» bilan 15 ta (T-535: «Testlar»). Qolgan hammasi
 * oʻchirilmagan — «Boshqa boʻlimlar» ichida (qulaylik auditi, 2026-12-25: 30 kunda deyarli
 * ishlatilmagan). Yangi band shu yerga yozilmasa — oʻzi «Boshqa boʻlimlar»ga tushadi.
 */
const MENU_GROUPS: readonly { key: 'lessons' | 'money' | 'center'; keys: StaffMenuKey[] }[] = [
  { key: 'lessons', keys: ['groups', 'results', 'tests', 'calendar'] },
  { key: 'money', keys: ['debtors', 'payments', 'finance'] },
  { key: 'center', keys: ['reports', 'settings', 'help'] },
];

export interface SideMenu {
  daily: StaffMenuItem[];
  groups: { key: 'lessons' | 'money' | 'center'; items: StaffMenuItem[] }[];
  other: StaffMenuItem[];
}

/** Yon panel bandlari: kunlik, asosiy boʻlimlar va «Boshqa boʻlimlar». Hech bir band tushib qolmaydi. */
export function sideMenuFor(permissions: Iterable<string>, hidden: readonly string[]): SideMenu {
  const all = staffMenuFor(permissions, hidden).flatMap((g) => g.items);
  const pick = (keys: readonly StaffMenuKey[]) =>
    keys.flatMap((key) => all.filter((i) => i.key === key));
  const daily = pick(DAILY_KEYS);
  const groups = MENU_GROUPS.map((g) => ({ key: g.key, items: pick(g.keys) })).filter(
    (g) => g.items.length > 0,
  );
  const shown = new Set([...daily, ...groups.flatMap((g) => g.items)]);
  return { daily, groups, other: all.filter((i) => !shown.has(i)) };
}

/** Band ichidagi, yoʻli boshqacha boshlanadigan ekranlar: yon panelda shu band faol koʻrinadi. */
export const INNER_PATHS: Partial<Record<StaffMenuKey | 'students', readonly string[]>> = {
  students: ['/staff/student'],
  calendar: ['/staff/lessons'],
  results: ['/results'],
  finance: ['/staff/expenses'],
  // «Hisobni noldan boshlash» — Sozlamalar ichida (T-527): menyuda adashib bosilmasin
  settings: ['/staff/debt-reset'],
  chat: ['/staff/announcements', '/staff/undelivered', '/staff/bot-blocked'],
};

/** Xabarlar ekrani yuqorisidagi havolalar (E'lonlar, Yetib bormagan) — ruxsat boʻyicha. */
export function chatLinksFor(
  permissions: Iterable<string>,
  menu: readonly StaffMenuItem[] = STAFF_MENU,
): StaffMenuItem[] {
  const has = new Set(permissions);
  if (!has.has('chat.handle')) return [];
  return menu.filter((i) => i.inChat && i.permission !== null && has.has(i.permission));
}

/** Ruxsat bor va tabda yoʻq bandlar, boʻlimlar tartibida. */
export function staffMenuFor(
  permissions: Iterable<string>,
  tabPaths: readonly string[],
  menu: readonly StaffMenuItem[] = STAFF_MENU,
): { section: StaffSection; items: StaffMenuItem[] }[] {
  const has = new Set(permissions);
  const shown = menu.filter(
    (i) =>
      (i.permission === null || has.has(i.permission)) &&
      !tabPaths.includes(i.to) &&
      !(i.inChat && has.has('chat.handle')),
  );
  return STAFF_SECTIONS.map((section) => ({
    section,
    items: shown.filter((i) => i.section === section),
  })).filter((g) => g.items.length > 0);
}

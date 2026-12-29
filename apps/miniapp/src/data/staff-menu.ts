/**
 * Xodim rejimidagi ekranlar katalogi (11-ux §2, T-130, T-545). Har band — ruxsat (02 matritsa) va
 * yoʻl. Telefondagi joyi: pastki panel, «Yana», «Moliya» yoki «Boshqa imkoniyatlar». Yangi ekran
 * shu roʻyxatga qoʻshiladi — joyi aytilmasa, oʻzi «Boshqa imkoniyatlar»ga tushadi.
 */
export type StaffSection =
  'admission' | 'lessons' | 'money' | 'comms' | 'control' | 'setup' | 'self';
export type StaffMenuKey =
  | 'newStudent'
  | 'joinRequests'
  | 'leads'
  | 'linkRequests'
  | 'parentless'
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

/** «Boshqa imkoniyatlar» sahifasidagi tartib. */
export const STAFF_SECTIONS: readonly StaffSection[] = [
  'admission',
  'money',
  'setup',
  'control',
  'self',
  'comms',
  'lessons',
];

export const STAFF_MENU: readonly StaffMenuItem[] = [
  { key: 'newStudent', section: 'admission', permission: 'student.manage', to: '/staff/new' },
  // «Qabul» bandlari «Bugun»da faqat ish kelganda chiqadi (T-530) — doimiy joyi «Yana»da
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
  {
    key: 'parentless',
    section: 'admission',
    permission: 'student.manage',
    to: '/staff/parentless',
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
  { key: 'reports', section: 'money', permission: 'stats.operational', to: '/staff/reports' },
  { key: 'forecasts', section: 'control', permission: 'stats.operational', to: '/staff/forecasts' },
  { key: 'audit', section: 'control', permission: 'audit.view', to: '/staff/audit' },
  { key: 'people', section: 'setup', permission: 'staff.manage', to: '/staff/people' },
  // Kam o'zgaradigan sozlamalar (Sanjar, 2026-12-15): «Kundalik»dan — «Sozlash»ga
  { key: 'courses', section: 'setup', permission: 'course.manage', to: '/staff/courses' },
  { key: 'rooms', section: 'setup', permission: 'course.manage', to: '/staff/rooms' },
  { key: 'holidays', section: 'setup', permission: 'lesson.manage', to: '/staff/holidays' },
  { key: 'settings', section: 'setup', permission: 'settings.manage', to: '/staff/settings' },
  { key: 'studentView', section: 'self', permission: 'student.view', to: '/staff/view' },
  { key: 'assistant', section: 'self', permission: 'student.manage', to: '/staff/assistant' },
  { key: 'help', section: 'self', permission: null, to: '/staff/help' },
  { key: 'sessions', section: 'self', permission: null, to: '/staff/sessions' },
];

/** Pastki panelda turgan bandlar («Bugun» va «Oʻquvchilar» — alohida, menyu bandi emas). */
const TAB_KEYS: readonly StaffMenuKey[] = ['attendance', 'finance'];

/** Pulga oid bandlar — «Moliya» ichida: pul bir joyda (Sanjar, 2026-12-29). */
const MONEY_KEYS: readonly StaffMenuKey[] = [
  'pay',
  'payments',
  'payroll',
  'reports',
  'debtors',
  'addExpense',
];

/** «Hisobotlar» ichida turadi (T-561) — roʻyxatda takrorlanmaydi, qidiruvda topiladi. */
const IN_REPORTS: readonly StaffMenuKey[] = ['forecasts'];

export type MoreGroupKey = 'inbox' | 'study' | 'center';

/**
 * «Yana»: koʻp ishlatiladigan bandlar (T-545). «Boshqa imkoniyatlar» bilan birga 9 tadan oshmaydi —
 * 30 bandli uzun roʻyxat bir marta sinalgan va noqulay chiqqan.
 */
const MORE_GROUPS: readonly { key: MoreGroupKey; keys: readonly StaffMenuKey[] }[] = [
  { key: 'inbox', keys: ['chat', 'joinRequests'] },
  { key: 'study', keys: ['groups', 'calendar', 'tests', 'results'] },
  { key: 'center', keys: ['settings', 'help'] },
];

/** «Bugun»da doimiy tugmasi bor — roʻyxatda takrorlanmaydi, qidiruvda topiladi. */
const ON_TODAY: readonly StaffMenuKey[] = ['newStudent'];

export interface StaffMenu {
  more: { key: MoreGroupKey; items: StaffMenuItem[] }[];
  money: StaffMenuItem[];
  other: { section: StaffSection; items: StaffMenuItem[] }[];
  /** Ruxsatdagi hamma band: «Boshqa imkoniyatlar» qidiruvi shundan topadi. */
  all: StaffMenuItem[];
}

/** Ruxsati bor bandlar; Xabarlar ichidagilar faqat Xabarlarga kira olmaydigan xodimga chiqadi. */
export function permittedItems(
  permissions: Iterable<string>,
  menu: readonly StaffMenuItem[] = STAFF_MENU,
): StaffMenuItem[] {
  const has = new Set(permissions);
  return menu.filter(
    (i) =>
      (i.permission === null || has.has(i.permission)) && !(i.inChat && has.has('chat.handle')),
  );
}

/** Bandlar joylari ruxsat boʻyicha. Hech bir band tushib qolmaydi (test tekshiradi). */
export function staffMenuFor(permissions: Iterable<string>): StaffMenu {
  const all = permittedItems(permissions);
  const pick = (keys: readonly StaffMenuKey[]) =>
    keys.flatMap((key) => all.filter((i) => i.key === key));
  const more = MORE_GROUPS.map((g) => ({ key: g.key, items: pick(g.keys) }));
  const placed = new Set<StaffMenuKey>([
    ...TAB_KEYS,
    ...MONEY_KEYS,
    ...ON_TODAY,
    ...IN_REPORTS,
    ...MORE_GROUPS.flatMap((g) => g.keys),
  ]);
  const rest = all.filter((i) => !placed.has(i.key));
  return {
    more: more.filter((g) => g.items.length > 0),
    money: pick(MONEY_KEYS),
    other: STAFF_SECTIONS.map((section) => ({
      section,
      items: rest.filter((i) => i.section === section),
    })).filter((g) => g.items.length > 0),
    all,
  };
}

/** «Moliya» tabi: pulga oid bittagina ruxsat ham yetadi (foyda alohida `finance.view` bilan). */
export const MONEY_PERMISSIONS: readonly string[] = STAFF_MENU.filter(
  (i) => i.key === 'finance' || MONEY_KEYS.includes(i.key),
).flatMap((i) => (i.permission ? [i.permission] : []));

/** Band ichidagi, yoʻli boshqacha boshlanadigan ekranlar: menyuda shu band faol koʻrinadi. */
export const INNER_PATHS: Partial<Record<StaffMenuKey | 'students', readonly string[]>> = {
  students: ['/staff/student', '/staff/new'],
  calendar: ['/staff/lessons'],
  results: ['/results'],
  finance: ['/staff/expenses'],
  reports: ['/staff/forecasts'],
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

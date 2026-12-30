/**
 * Xodim rejimidagi ekranlar katalogi (11-ux §2, T-130, T-545). Har band — ruxsat (02 matritsa) va
 * yoʻl. Telefondagi joyi: pastki panel, «Yana», «Moliya» yoki «Boshqa imkoniyatlar». Yangi ekran
 * shu roʻyxatga qoʻshiladi — joyi aytilmasa, oʻzi «Boshqa imkoniyatlar»ga tushadi. «Nima kerak?»
 * qidiruvi (telefonda ham, kompyuterda ham) hammasini topadi.
 */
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
  | 'archive'
  | 'assistant'
  | 'studentView'
  | 'help';

export interface StaffMenuItem {
  key: StaffMenuKey;
  /** `null` — har xodimga. */
  permission: string | null;
  to: string;
  /**
   * Boshqa sahifa ichida turadi: shu sahifaga ruxsati bor xodimga menyuda alohida qator chiqmaydi,
   * faqat qidiruvda topiladi. U sahifaga ruxsati yoʻq xodimda — menyuda qoladi, yoʻqolib qolmaydi.
   */
  within?: string;
}

/** «Bugun» sahifasi (`/dashboard/director`) ruxsati: soʻrovlar shu yerda koʻrinadi. */
const TODAY = 'stats.operational';

export const STAFF_MENU: readonly StaffMenuItem[] = [
  { key: 'newStudent', permission: 'student.manage', to: '/staff/new' },
  {
    key: 'joinRequests',
    permission: 'student.manage',
    to: '/staff/join-requests',
  },
  { key: 'leads', permission: 'lead.manage', to: '/staff/leads' },
  // Soʻrovlar menyuda turmaydi (Sanjar, 2026-12-30): kelganda «Bugun» → «Eʼtibor kerak»da chiqadi
  {
    key: 'linkRequests',
    permission: 'student.manage',
    to: '/staff/link-requests',
    within: TODAY,
  },
  {
    key: 'parentless',
    permission: 'student.manage',
    to: '/staff/parentless',
    within: TODAY,
  },
  // «Kundalik» (Sanjar, 2026-12-15): har kungi ishlar — eng ko'p ishlatiladigani tepada
  {
    key: 'attendance',
    permission: 'attendance.edit_past',
    to: '/staff/attendance',
  },
  // `group.view` ustozda ham bor — xodim menyusi faqat Admin/Director tablari bilan ko'rinadi
  { key: 'groups', permission: 'group.view', to: '/staff/groups' },
  // T-214: davomat, uyga vazifa, testlar (T-227)
  { key: 'results', permission: 'group.view', to: '/staff/results' },
  // T-535: hamma guruhlar testlari va «Yangi test» (ustozda — pastki menyuda)
  { key: 'tests', permission: 'test.manage', to: '/tests' },
  { key: 'calendar', permission: 'lesson.manage', to: '/staff/calendar' },
  { key: 'pay', permission: 'payment.create', to: '/staff/pay' },
  // `billing.view` ota-onada ham bor — markaz ro'yxati faqat xodimga (web W-15 bilan bir xil)
  { key: 'debtors', permission: 'payment.review', to: '/staff/debtors' },
  { key: 'payments', permission: 'payment.review', to: '/staff/payments' },
  { key: 'queue', permission: 'payment.review', to: '/staff/queue', within: TODAY },
  { key: 'cash', permission: 'cash.close', to: '/staff/cash' },
  { key: 'addExpense', permission: 'expense.manage', to: '/staff/expenses/new' },
  { key: 'finance', permission: 'finance.view', to: '/staff/finance' },
  { key: 'payroll', permission: 'payroll.manage', to: '/staff/payroll' },
  // Kam ishlatiladi (egasi, 2026-12-14) — boʻlim oxirida
  { key: 'discounts', permission: 'discount.grant', to: '/staff/discounts' },
  // ADR 0012: «Murojaatlar» oʻrniga — ota-ona va oʻquvchi bilan yozishma
  { key: 'chat', permission: 'chat.handle', to: '/staff/chat' },
  {
    key: 'announcements',
    permission: 'announcement.send',
    to: '/staff/announcements',
    within: 'chat.handle',
  },
  {
    key: 'undelivered',
    permission: 'student.manage',
    to: '/staff/undelivered',
    within: 'chat.handle',
  },
  {
    key: 'botBlocked',
    permission: 'student.manage',
    to: '/staff/bot-blocked',
    within: 'chat.handle',
  },
  { key: 'approvals', permission: 'approval.decide', to: '/staff/approvals', within: TODAY },
  // `stats.operational` ustozda ham bor (scope bilan) — markaz hisobotlari faqat xodim menyusida
  { key: 'reports', permission: 'stats.operational', to: '/staff/reports' },
  // Hisobotlar ichida
  {
    key: 'forecasts',
    permission: 'stats.operational',
    to: '/staff/forecasts',
    within: 'stats.operational',
  },
  { key: 'audit', permission: 'audit.view', to: '/staff/audit' },
  // Sozlamalar ichida (T-605); sozlamaga ruxsati yoʻq xodimda menyuda qoladi
  { key: 'archive', permission: 'student.manage', to: '/staff/archive', within: 'settings.manage' },
  { key: 'people', permission: 'staff.manage', to: '/staff/people' },
  { key: 'courses', permission: 'course.manage', to: '/staff/courses' },
  // «Kurslar va xonalar» ichida
  { key: 'holidays', permission: 'lesson.manage', to: '/staff/holidays', within: 'course.manage' },
  { key: 'settings', permission: 'settings.manage', to: '/staff/settings' },
  { key: 'studentView', permission: 'student.view', to: '/staff/view' },
  { key: 'assistant', permission: 'student.manage', to: '/staff/assistant' },
  { key: 'help', permission: null, to: '/staff/help' },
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

/**
 * «Boshqa imkoniyatlar» (Sanjar, 2026-12-30): 8 band — odamlar va markaz, pul, nazorat va yordam.
 * Joyi aytilmagan yangi band oxirgi guruhga tushadi.
 */
const OTHER_GROUPS: readonly (readonly StaffMenuKey[])[] = [
  ['leads', 'people', 'courses'],
  ['cash', 'discounts'],
  ['audit', 'studentView', 'assistant'],
];

/** «Bugun»da doimiy tugmasi bor — roʻyxatda takrorlanmaydi, qidiruvda topiladi. */
const ON_TODAY: readonly StaffMenuKey[] = ['newStudent'];

export interface StaffMenu {
  more: { key: MoreGroupKey; items: StaffMenuItem[] }[];
  money: StaffMenuItem[];
  /** Nomsiz guruhlar. */
  other: StaffMenuItem[][];
  /** Ruxsatdagi hamma band: «Boshqa imkoniyatlar» qidiruvi shundan topadi. */
  all: StaffMenuItem[];
}

/** Ruxsati bor hamma band. */
export function permittedItems(permissions: Iterable<string>): StaffMenuItem[] {
  const has = new Set(permissions);
  return STAFF_MENU.filter((i) => i.permission === null || has.has(i.permission));
}

/** Bandlar joylari ruxsat boʻyicha. Hech bir band tushib qolmaydi (test tekshiradi). */
export function staffMenuFor(permissions: Iterable<string>): StaffMenu {
  const has = new Set(permissions);
  const all = permittedItems(has);
  const pick = (keys: readonly StaffMenuKey[]) =>
    keys.flatMap((key) => all.filter((i) => i.key === key));
  const more = MORE_GROUPS.map((g) => ({ key: g.key, items: pick(g.keys) }));
  const placed = new Set<StaffMenuKey>([
    ...TAB_KEYS,
    ...MONEY_KEYS,
    ...ON_TODAY,
    ...MORE_GROUPS.flatMap((g) => g.keys),
    ...OTHER_GROUPS.flat(),
  ]);
  const inside = (i: StaffMenuItem) => i.within !== undefined && has.has(i.within);
  const rest = all.filter((i) => !placed.has(i.key) && !inside(i));
  return {
    more: more.filter((g) => g.items.length > 0),
    money: pick(MONEY_KEYS),
    other: [...OTHER_GROUPS.map(pick), rest].filter((g) => g.length > 0),
    all,
  };
}

/** «Moliya» tabi: pulga oid bittagina ruxsat ham yetadi (foyda alohida `finance.view` bilan). */
export const MONEY_PERMISSIONS: readonly string[] = STAFF_MENU.filter(
  (i) => i.key === 'finance' || MONEY_KEYS.includes(i.key),
).flatMap((i) => (i.permission ? [i.permission] : []));

/** Band ichidagi, yoʻli boshqacha boshlanadigan ekranlar: menyuda shu band faol koʻrinadi. */
export const INNER_PATHS: Partial<Record<StaffMenuKey | 'students', readonly string[]>> = {
  students: ['/staff/student', '/staff/new', '/staff/parentless'],
  courses: ['/staff/rooms', '/staff/holidays'],
  reports: ['/staff/forecasts'],
  calendar: ['/staff/lessons'],
  results: ['/results'],
  finance: ['/staff/expenses'],
  // «Hisobni noldan boshlash» — Sozlamalar ichida (T-527): menyuda adashib bosilmasin
  settings: ['/staff/debt-reset'],
  chat: ['/staff/announcements', '/staff/undelivered', '/staff/bot-blocked'],
};

/** Xabarlar ekrani yuqorisidagi havolalar (E'lonlar, Yetib bormagan) — ruxsat boʻyicha. */
export function chatLinksFor(permissions: readonly string[]): StaffMenuItem[] {
  if (!permissions.includes('chat.handle')) return [];
  return permittedItems(permissions).filter((i) => i.within === 'chat.handle');
}

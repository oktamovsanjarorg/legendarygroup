import type { RoleCode } from '@lg/contracts';

/**
 * `startapp` deep link'lari (docs/ux/screens.md §5, 11-ux §4.9).
 * Format: `<prefiks>_<id>` yoki aniq kalit (`pay_q`); ≤ 64 belgi, `[A-Za-z0-9_-]`.
 */
export interface DeepLink {
  screen: string;
  /** Qaysi rol(lar) uchun — boshqa rolda ochilsa, foydalanuvchida bo'lsa shu rolga o'tiladi. */
  roles: readonly RoleCode[];
  id?: string;
}

interface Rule {
  key: string;
  screen: string;
  roles: readonly RoleCode[];
  /** `true` — aniq kalit (id'siz), aks holda prefiks. */
  exact?: boolean;
}

const STAFF: readonly RoleCode[] = ['admin', 'director'];
/** T-214: natijalar — xodim va ustoz (scope serverda). */
const RESULTS: readonly RoleCode[] = ['admin', 'director', 'teacher'];
/** T-262: ota-ona va oʻquvchi (yozishma, oʻz natijalari — `/results` rolga qarab). */
const FAMILY: readonly RoleCode[] = ['guardian', 'student'];

/** Tartib muhim: aniq kalitlar prefikslardan oldin (`pay_q` ≠ `pay_<id>`). */
export const DEEP_LINK_RULES: readonly Rule[] = [
  { key: 'pay_q', screen: 'MS-02', roles: STAFF, exact: true },
  { key: 'lnk', screen: 'MS-11', roles: STAFF, exact: true },
  // BR-21: «Qoʻngʻiroq qiling» roʻyxati → Qarzdorlar
  { key: 'debt', screen: 'MS-08', roles: STAFF, exact: true },
  // T-262: bildirishnoma tugmalari — «Javob yozish» (yozishma) va «Natijani koʻrish» (oʻz natijalari)
  { key: 'msg', screen: 'MG-12', roles: FAMILY, exact: true },
  { key: 'myres', screen: 'MG-02', roles: FAMILY, exact: true },
  { key: 'stk', screen: 'MS-14', roles: STAFF },
  { key: 'att', screen: 'MT-02', roles: ['teacher'] },
  { key: 'imp', screen: 'MT-08', roles: RESULTS },
  { key: 'les', screen: 'MG-01', roles: ['guardian'] },
  { key: 'res', screen: 'MG-02', roles: ['guardian'] },
  { key: 'tst', screen: 'MG-03', roles: ['guardian'] },
  { key: 'rep', screen: 'MG-04', roles: ['guardian'] },
  { key: 'bil', screen: 'MG-05', roles: ['guardian'] },
  { key: 'pay', screen: 'MG-06', roles: ['guardian'] },
  { key: 'sub', screen: 'MG-07', roles: ['guardian'] },
  { key: 'tik', screen: 'MG-09', roles: ['guardian'] },
  { key: 'apr', screen: 'MS-03', roles: ['director'] },
  { key: 'stu', screen: 'MS-05', roles: STAFF },
  { key: 'nat', screen: 'MR-01', roles: RESULTS, exact: true },
  { key: 'jrn', screen: 'MR-02', roles: RESULTS },
  { key: 'rst', screen: 'MR-03', roles: [...RESULTS, 'guardian', 'student'] },
  { key: 'rts', screen: 'MR-04', roles: RESULTS },
  // T-276: «Test ochildi» / eslatma xabari → oʻquvchining test sahifasi (M-STU-07)
  { key: 'otst', screen: 'M-STU-07', roles: ['student'] },
];

const PARAM = /^[A-Za-z0-9_-]{1,64}$/;
const ID = /^[A-Za-z0-9-]+$/;

/**
 * `start_param` (t.me/…/app?startapp=) yoki bot xabaridagi `web_app` tugmasi URL'idagi `?startapp=`
 * (inline `web_app` tugmasi `start_param` bermaydi — T-276).
 */
export function startParamOf(fromTelegram: string | undefined, search: string): string | undefined {
  return fromTelegram || new URLSearchParams(search).get('startapp') || undefined;
}

/** Noto'g'ri yoki noma'lum parametr — `null` (bosh sahifa ochiladi). */
export function parseStartParam(
  param: string | undefined,
  rules: readonly Rule[] = DEEP_LINK_RULES,
): DeepLink | null {
  if (!param || !PARAM.test(param)) return null;
  for (const r of rules) {
    if (r.exact) {
      if (param === r.key) return { screen: r.screen, roles: r.roles };
      continue;
    }
    const prefix = `${r.key}_`;
    if (!param.startsWith(prefix)) continue;
    const id = param.slice(prefix.length);
    return ID.test(id) ? { screen: r.screen, roles: r.roles, id } : null;
  }
  return null;
}

/**
 * Ekran → yo'l. Har ekran vazifasi (T-111 MT-02, T-116 MG-01 ...) shu yerga qo'shadi;
 * hali qurilmagan ekranga link — bosh sahifa (bo'sh "tez orada" sahifa yo'q).
 * Har yo'l router'da mavjudligi — `deep-link-routes.test.ts`.
 */
export const SCREEN_PATHS: Readonly<Record<string, (id?: string) => string>> = {
  'MT-01': () => '/',
  'MT-02': (id) => (id ? `/lesson/${id}` : '/'),
  'MT-04': () => '/groups',
  // T-584: botga tashlangan Excel fayl — koʻrib chiqish va tasdiqlash.
  'MT-08': (id) => (id ? `/tests/import/${id}` : '/tests'),
  'MT-09': () => '/schedule',
  'MG-01': () => '/',
  'MG-02': () => '/results',
  // MG-03 (bitta test) — natijalar ekrani ichida.
  'MG-03': () => '/results',
  // MG-04 haftalik/oylik hisobot xabari → farzandning to'liq hisoboti (T-214, PDF/Excel).
  'MG-04': (id) => (id ? `/results/student/${id}` : '/results'),
  'MG-05': () => '/payments',
  // Farzand MG-06 ichida tanlanadi (bir nechta farzand) — id yo'lga kirmaydi.
  'MG-06': () => '/pay',
  'MG-07': (id) => (id ? `/submission/${id}` : '/payments'),
  'MG-08': () => '/absence',
  'MG-09': () => '/tickets',
  // MG-12 / M-STU-05 — yozishma (ADR 0012).
  'MG-12': () => '/chat',
  'MS-01': () => '/',
  'MS-02': () => '/staff/queue',
  'MS-03': (id) => (id ? `/staff/approvals/${id}` : '/staff/approvals'),
  'MS-04': () => '/staff/search',
  'MS-08': () => '/staff/debtors',
  'MS-09': () => '/staff/leads',
  'MS-11': () => '/staff/link-requests',
  'MS-12': (id) => (id ? `/staff/groups/${id}` : '/staff/groups'),
  'MS-13': () => '/staff/attendance',
  'MS-20': () => '/staff/groups/new',
  'MS-21': () => '/staff/courses',
  'MS-22': () => '/staff/calendar',
  // MS-14 «Murojaatlar» — ADR 0012: o'rniga yozishma (Q-137).
  'MS-14': () => '/staff/chat',
  'MS-15': () => '/staff/announcements',
  'MS-16': () => '/staff/cash',
  'MS-18': () => '/staff/expenses/new',
  'MS-26': () => '/staff/undelivered',
  'MS-33': () => '/staff/audit',
  'MS-27': () => '/staff/finance',
  'MS-28': () => '/staff/payroll',
  'MS-29': () => '/staff/reports',
  'MS-30': () => '/staff/forecasts',
  'MS-31': () => '/staff/people',
  'MS-32': () => '/staff/settings',
  'MS-34': () => '/staff/help',
  'MS-25': () => '/staff/groups',
  'MS-05': (id) => (id ? `/staff/student/${id}` : '/staff/search'),
  // T-214 «Natijalar»: umumiy, guruh jurnali, o'quvchi hisoboti, test natijalari.
  'MR-01': () => '/results/overview',
  'MR-02': (id) => (id ? `/results/journal/${id}` : '/results/overview'),
  'MR-03': (id) => (id ? `/results/student/${id}` : '/'),
  'MR-04': (id) => (id ? `/results/test/${id}` : '/results/overview'),
  'M-STU-07': (id) => (id ? `/tests/${id}` : '/tests'),
};

export function deepLinkPath(
  link: DeepLink,
  paths: Readonly<Record<string, (id?: string) => string>> = SCREEN_PATHS,
): string | null {
  return paths[link.screen]?.(link.id) ?? null;
}

/** Link boshqa rol uchun bo'lsa — foydalanuvchining mos roli; mos kelmasa yoki shart emas — `null`. */
export function roleForLink(
  link: DeepLink | null,
  userRoles: readonly RoleCode[],
  active: RoleCode | undefined,
): RoleCode | null {
  if (!link || (active && link.roles.includes(active))) return null;
  return link.roles.find((r) => userRoles.includes(r)) ?? null;
}

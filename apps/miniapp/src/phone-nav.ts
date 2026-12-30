import type { TabItem } from '@lg/ui-tg';
import { INNER_PATHS, STAFF_MENU, type StaffMenuKey } from './data/staff-menu.js';

/** «Yana» tabi (T-545): xodimning qolgan hamma boʻlimi. */
export const MORE_PATH = '/staff/more';
/** Kam ishlatiladiganlari — bitta ichkarida, qidiruv bilan. */
export const OTHER_PATH = '/staff/more/other';

const pathsOf = (...keys: StaffMenuKey[]): string[] =>
  STAFF_MENU.filter((i) => keys.includes(i.key)).flatMap((i) => [
    i.to,
    ...(INNER_PATHS[i.key] ?? []),
  ]);

/** «Yana» sahifasi bor rollar: xodim va ustoz (oʻquvchining `/profile`i — oddiy sahifa). */
const MORE_SCREENS: readonly string[] = ['MS-06', 'MT-11'];

/** Tab ichidagi, yoʻli boshqacha boshlanadigan ekranlar (tabi bor rolga tegishlisi ishlaydi). */
const INSIDE: Readonly<Record<string, readonly string[]>> = {
  // Soʻrovlar «Bugun»dagi «Eʼtibor kerak»dan ochiladi
  '/': pathsOf('queue', 'approvals', 'linkRequests'),
  '/staff/search': INNER_PATHS.students ?? [],
  '/staff/attendance': ['/staff/lessons'],
  '/attendance': ['/lesson'],
  '/groups': ['/group', '/results/student'],
  '/results': ['/child-test'],
  '/payments': ['/pay', '/receipt', '/submission'],
  '/profile': ['/settings', '/notifications'],
  '/settings': ['/notifications'],
  '/staff/finance': pathsOf('finance', 'pay', 'debtors', 'payments', 'reports', 'payroll'),
};

/** Tab ichidagi sahifalar (kompyuter yon menyusi ham shundan). */
export const insideOf = (tab: string): readonly string[] | undefined => INSIDE[tab];

const under = (path: string, base: string) => path === base || path.startsWith(`${base}/`);

/** Ichki sahifada qaysi tab belgilanadi; hech biriniki boʻlmasa — «Yana», u yoʻq rolda — bosh sahifa. */
export function activeTab(tabs: readonly TabItem[], path: string): string {
  if (tabs.some((x) => x.to === path)) return path;
  const own = tabs.find((x) => [x.to, ...(INSIDE[x.to] ?? [])].some((b) => under(path, b)));
  return own?.to ?? tabs.find(isMore)?.to ?? '/';
}

const isMore = (x: TabItem) => MORE_SCREENS.includes(x.screen);

/** «Yana»si bor rol: xodim va ustoz (boʻlim joyi oʻzgargani shularga aytiladi). */
export const hasMore = (tabs: readonly TabItem[]): boolean => tabs.some(isMore);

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

/** Tab ichidagi, yoʻli boshqacha boshlanadigan ekranlar. */
const INSIDE: Readonly<Record<string, readonly string[]>> = {
  '/staff/search': INNER_PATHS.students ?? [],
  '/staff/attendance': ['/staff/lessons'],
  '/staff/finance': pathsOf('finance', 'pay', 'debtors', 'payments', 'reports', 'payroll'),
};

const under = (path: string, base: string) => path === base || path.startsWith(`${base}/`);

/** Xodim ichki sahifasida qaysi tab belgilanadi; hech biriniki boʻlmasa — «Yana». */
export function activeTab(tabs: readonly TabItem[], path: string): string {
  if (tabs.some((x) => x.to === path)) return path;
  const own = tabs.find((x) => [x.to, ...(INSIDE[x.to] ?? [])].some((b) => under(path, b)));
  return own?.to ?? (hasMore(tabs) ? MORE_PATH : path);
}

/** Xodim menyusimi: bu rolda panel ichki sahifalarda ham turadi — istalgan joydan oʻtiladi. */
export const hasMore = (tabs: readonly TabItem[]): boolean => tabs.some((x) => x.to === MORE_PATH);

import type { miniappMessages as t } from '@lg/i18n';
import { permittedItems, type StaffMenuItem } from './staff-menu.js';

export type HelpKey = keyof typeof t.staffHelp.tasks;

/** Eng kerakli ishlar — shu tartibda; ruxsati yoʻgʻi chiqmaydi. */
export const HELP_ORDER: readonly HelpKey[] = [
  'newStudent',
  'pay',
  'debtors',
  'attendance',
  'chat',
  'finance',
  'payroll',
  'people',
  'groups',
  'announcements',
  'leads',
  'tests',
];

export const HELP_LIMIT = 8;

export type HelpTask = StaffMenuItem & { key: HelpKey };

/** Ruxsatdagi birinchi 8 ta ish: nomi, ruxsati va yoʻli — menyu bandidan. */
export function helpFor(permissions: readonly string[]): HelpTask[] {
  const items = permittedItems(permissions);
  return HELP_ORDER.flatMap((key) =>
    items.flatMap((i) => (i.key === key ? [{ ...i, key }] : [])),
  ).slice(0, HELP_LIMIT);
}

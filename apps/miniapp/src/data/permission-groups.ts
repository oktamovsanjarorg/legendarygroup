import type { Permission } from '@lg/contracts';
import { miniappMessages as t } from '@lg/i18n';
import { type PermissionRow, toggleCall } from './staff-people.js';

/** Ruxsatlar sahifasining boʻlimlari va almashtirgichlari (tartibi — ekrandagi tartib). */
export const PERMISSION_SECTIONS = {
  money: [
    'pay',
    'balances',
    'reverse',
    'cash',
    'discount',
    'expense',
    'finance',
    'payroll',
    'myPay',
  ],
  students: ['studentView', 'studentManage', 'studentDelete', 'leads'],
  lessons: ['groups', 'lessons', 'attendance', 'grades', 'results'],
  messages: ['announce', 'chat'],
  control: ['staff', 'settings', 'control'],
} as const;

export type ToggleKey = (typeof PERMISSION_SECTIONS)[keyof typeof PERMISSION_SECTIONS][number];

/**
 * Har ruxsat — aynan bitta almashtirgichda (yangi ruxsat qoʻshilsa, typecheck yiqiladi).
 * `null` — faqat ota-ona/oʻquvchiniki: xodim sahifasida chiqmaydi.
 */
export const TOGGLE_OF: Record<Permission, ToggleKey | null> = {
  'payment.create': 'pay',
  'payment.review': 'pay',
  'billing.view': 'balances',
  'payment.reverse': 'reverse',
  'payment.refund': 'reverse',
  'cash.close': 'cash',
  'discount.grant': 'discount',
  'penalty.waive': 'discount',
  'debt.write_off': 'discount',
  'expense.manage': 'expense',
  'finance.view': 'finance',
  'payroll.manage': 'payroll',
  'payroll.view_own': 'myPay',
  'student.view': 'studentView',
  'student.manage': 'studentManage',
  'student.delete': 'studentDelete',
  'lead.manage': 'leads',
  'group.view': 'groups',
  'group.manage': 'groups',
  'course.manage': 'groups',
  'lesson.manage': 'lessons',
  'attendance.mark': 'attendance',
  'attendance.edit_past': 'attendance',
  'absence.notify': 'attendance',
  'grade.write': 'grades',
  'test.manage': 'grades',
  'results.view': 'results',
  'stats.operational': 'results',
  'announcement.send': 'announce',
  'chat.handle': 'chat',
  'chat.handle_own': 'chat',
  'ticket.handle': 'chat',
  'staff.manage': 'staff',
  'staff.permissions': 'staff',
  'settings.manage': 'settings',
  'audit.view': 'control',
  'approval.decide': 'control',
  'payment.submit': null,
  'ticket.create': null,
  'chat.write': null,
};

export const toggleLabel = (key: ToggleKey): string => t.staffPeople.toggles[key];

export type ToggleState = 'on' | 'off' | 'partial';

export interface Toggle {
  key: ToggleKey;
  rows: readonly PermissionRow[];
  state: ToggleState;
}

/** Saqlanmagan tanlovlar: kalit yoʻq — tegilmagan (ruxsatlari qanday boʻlsa, shunday qoladi). */
export type ToggleDraft = Partial<Record<ToggleKey, boolean>>;

const stateOf = (rows: readonly PermissionRow[]): ToggleState => {
  if (rows.every((r) => r.effective)) return 'on';
  return rows.some((r) => r.effective) ? 'partial' : 'off';
};

/** Shu xodimda bor almashtirgichlar (ruxsati yoʻq boʻlim chiqmaydi). */
export function togglesOf(rows: readonly PermissionRow[]): Toggle[] {
  const keys: ToggleKey[] = Object.values(PERMISSION_SECTIONS).flat();
  return keys.flatMap((key) => {
    const own = rows.filter((r) => TOGGLE_OF[r.permission] === key);
    return own.length > 0 ? [{ key, rows: own, state: stateOf(own) }] : [];
  });
}

/**
 * Bosilgandagi yangi qoralama. Bir qismi yoqilgan boʻlsa: hammasi yoqiladi → oʻchadi → avvalgi
 * holiga qaytadi. Aks holda ikkinchi bosish qoralamani bekor qiladi.
 */
export function flip(draft: ToggleDraft, toggle: Toggle): ToggleDraft {
  const { [toggle.key]: chosen, ...rest } = draft;
  if (chosen === undefined) return { ...rest, [toggle.key]: toggle.state !== 'on' };
  return toggle.state === 'partial' && chosen ? { ...rest, [toggle.key]: false } : rest;
}

/** Faqat tegilgan almashtirgichlarda holati oʻzgaradigan ruxsatlarning soʻrovlari. */
export const changedCalls = (userId: string, toggles: readonly Toggle[], draft: ToggleDraft) =>
  toggles.flatMap(({ key, rows }) => {
    const chosen = draft[key];
    if (chosen === undefined) return [];
    return rows.filter((r) => r.effective !== chosen).map((r) => toggleCall(userId, r));
  });

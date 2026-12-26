import type { OnlineTestView, TestAudienceOptions, TestTargets } from '@lg/contracts';
import { miniappMessages as t } from '@lg/i18n';

/** Test kimga: guruhlar va/yoki alohida oʻquvchilar; `nobody` — «Hozircha hech kim» (qoralama). */
export type Whom = { kind: 'nobody' } | { kind: 'some'; groupIds: string[]; studentIds: string[] };

export const NO_CHOICE: Whom = { kind: 'some', groupIds: [], studentIds: [] };

export const chosen = (w: Whom): TestTargets =>
  w.kind === 'nobody' ? { groupIds: [], studentIds: [] } : w;

export const targetsOf = (w: Whom): TestTargets => {
  const { groupIds, studentIds } = chosen(w);
  return { groupIds, studentIds };
};

export const isEmpty = (w: Whom) => {
  const c = chosen(w);
  return c.groupIds.length + c.studentIds.length === 0;
};

/** Test nechta oʻquvchiga boradi: ikki guruhdagi oʻquvchi bir marta sanaladi. */
export function audienceCount(w: Whom, options: TestAudienceOptions): number {
  const { groupIds, studentIds } = chosen(w);
  return options.students.filter(
    (s) => studentIds.includes(s.id) || s.groupIds.some((g) => groupIds.includes(g)),
  ).length;
}

const toggled = (ids: readonly string[], id: string) =>
  ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id];

export const toggleGroup = (w: Whom, id: string): Whom => {
  const c = chosen(w);
  return { kind: 'some', studentIds: c.studentIds, groupIds: toggled(c.groupIds, id) };
};
export const toggleStudent = (w: Whom, id: string): Whom => {
  const c = chosen(w);
  return { kind: 'some', groupIds: c.groupIds, studentIds: toggled(c.studentIds, id) };
};
export const allGroupsOn = (w: Whom, options: TestAudienceOptions) =>
  options.groups.length > 0 && options.groups.every((g) => chosen(w).groupIds.includes(g.id));
export const toggleAll = (w: Whom, options: TestAudienceOptions): Whom => ({
  kind: 'some',
  studentIds: chosen(w).studentIds,
  groupIds: allGroupsOn(w, options) ? [] : options.groups.map((g) => g.id),
});

/** «9-A, 9-B, 2 oʻquvchi». */
export function targetNames(groups: readonly { name: string }[], students: number): string {
  return [
    ...groups.map((g) => g.name),
    ...(students > 0 ? [t.testsHub.students.replace('{n}', String(students))] : []),
  ].join(', ');
}

export function whomNames(w: Whom, options: TestAudienceOptions): string {
  const c = chosen(w);
  return targetNames(
    options.groups.filter((g) => c.groupIds.includes(g.id)),
    c.studentIds.length,
  );
}

export const whomOf = (test: OnlineTestView): Whom => {
  const groupIds = test.targets.groups.map((g) => g.id);
  const studentIds = test.targets.students.map((s) => s.id);
  return { kind: 'some', groupIds, studentIds };
};

const storeKey = (userId: string) => `lg.tests.groups.${userId}`;

/** Oxirgi yuborilgan guruhlar: keyingi testda oʻzi belgilangan turadi (shu qurilmada). */
export function rememberGroups(userId: string, w: Whom): void {
  try {
    localStorage.setItem(storeKey(userId), JSON.stringify(chosen(w).groupIds));
  } catch {
    /* xotira yopiq — keyingi safar qoʻlda tanlanadi */
  }
}

/** Faqat hozir ham ustozda bor guruhlar; bitta guruhi boʻlsa — oʻsha. */
export function recallGroups(userId: string, options: TestAudienceOptions): Whom {
  const mine = options.groups.map((g) => g.id);
  if (mine.length === 1) return { kind: 'some', groupIds: mine, studentIds: [] };
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(storeKey(userId)) ?? '[]');
    const ids = Array.isArray(saved) ? mine.filter((id) => saved.includes(id)) : [];
    return { kind: 'some', groupIds: ids, studentIds: [] };
  } catch {
    return NO_CHOICE;
  }
}

/** Guruh ichidagi boʻlimlar (T-570). */
export const GROUP_TABS = ['students', 'tests', 'setup'] as const;
export type GroupTab = (typeof GROUP_TABS)[number];

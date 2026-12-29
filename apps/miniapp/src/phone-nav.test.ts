import { ROLE_PERMISSIONS } from '@lg/contracts';
import { describe, expect, it } from 'vitest';
import { activeTab, hasMore, MORE_PATH, OTHER_PATH } from './phone-nav.js';
import { tabsFor } from './tabs.js';

const tabs = tabsFor('director', ROLE_PERMISSIONS.director);

describe('Pastki panel ichki sahifalarda (T-545)', () => {
  it('ichki sahifada oʻz tabi belgilanadi, hech biriniki boʻlmasa — «Yana»', () => {
    for (const [path, tab] of [
      ['/', '/'],
      ['/staff/student/1/edit', '/staff/search'],
      ['/staff/new', '/staff/search'],
      ['/staff/lessons/1/attendance', '/staff/attendance'],
      ['/staff/pay', '/staff/finance'],
      ['/staff/payroll/run/2026-12', '/staff/finance'],
      ['/staff/expenses/new', '/staff/finance'],
      [OTHER_PATH, MORE_PATH],
      ['/staff/groups/1', MORE_PATH],
      ['/tests/1', MORE_PATH],
      ['/settings', MORE_PATH],
    ] as const)
      expect([path, activeTab(tabs, path)]).toEqual([path, tab]);
  });

  it('ruxsati yoʻq tab yoʻli — «Yana»; boshqa rolda oʻzgarishsiz', () => {
    expect(activeTab(tabsFor('admin', []), '/staff/pay')).toBe(MORE_PATH);
    const teacher = tabsFor('teacher', ROLE_PERMISSIONS.teacher);
    expect(hasMore(teacher)).toBe(false);
    expect(activeTab(teacher, '/tests')).toBe('/tests');
  });
});

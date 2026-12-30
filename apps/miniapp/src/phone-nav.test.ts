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
      ['/staff/link-requests', '/'],
      ['/staff/approvals/1', '/'],
      ['/staff/queue', '/'],
      ['/staff/forecasts', '/staff/finance'],
      ['/staff/parentless', '/staff/search'],
      ['/staff/holidays', MORE_PATH],
    ] as const)
      expect([path, activeTab(tabs, path)]).toEqual([path, tab]);
  });

  it('ruxsati yoʻq tab yoʻli — «Yana»; «Yana»si yoʻq rolda — bosh sahifa', () => {
    expect(activeTab(tabsFor('admin', []), '/staff/pay')).toBe(MORE_PATH);
    const student = tabsFor('student', ROLE_PERMISSIONS.student);
    expect(hasMore(student)).toBe(false);
    expect(activeTab(student, '/absence')).toBe('/');
  });

  it('oʻquvchi va ota-ona (T-565): ichki sahifada tegishli tab belgilanadi', () => {
    for (const [role, path, tab] of [
      ['student', '/schedule', '/'],
      ['student', '/tests/1/result', '/tests'],
      ['student', '/results/student/1', '/results'],
      ['student', '/settings', '/profile'],
      ['guardian', '/child-test/1', '/results'],
      ['guardian', '/pay', '/payments'],
      ['guardian', '/receipt/7', '/payments'],
      ['guardian', '/submission/1', '/payments'],
      ['guardian', '/absence', '/'],
      ['guardian', '/notifications', '/settings'],
    ] as const)
      expect([role, path, activeTab(tabsFor(role, ROLE_PERMISSIONS[role]), path)]).toEqual([
        role,
        path,
        tab,
      ]);
  });

  it('ota-onaga moliya ruxsati boʻlmasa «Toʻlovlar» koʻrsatilmaydi', () => {
    const to = (permissions: readonly string[]) =>
      tabsFor('guardian', permissions).map((x) => x.to);
    expect(to(['billing.view'])).toEqual(['/', '/results', '/payments', '/settings']);
    expect(to([])).toEqual(['/', '/results', '/settings']);
  });

  it('ustoz (T-557): dars — «Davomat», guruh va oʻquvchi — «Oʻquvchilar», qolgani — «Yana»', () => {
    const teacher = tabsFor('teacher', ROLE_PERMISSIONS.teacher);
    expect(teacher.map((x) => x.to)).toEqual(['/', '/attendance', '/groups', '/tests', '/profile']);
    expect(hasMore(teacher)).toBe(true);
    for (const [path, tab] of [
      ['/lesson/1', '/attendance'],
      ['/lesson/1/quick-test', '/attendance'],
      ['/group/1/student/2', '/groups'],
      ['/results/student/2', '/groups'],
      ['/tests/new', '/tests'],
      ['/schedule', '/profile'],
      ['/payroll/1', '/profile'],
      ['/staff/chat', '/profile'],
      ['/results/overview', '/profile'],
    ] as const)
      expect([path, activeTab(teacher, path)]).toEqual([path, tab]);
  });
});

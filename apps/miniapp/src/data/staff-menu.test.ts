import { ROLE_PERMISSIONS } from '@lg/contracts';
import { describe, expect, it } from 'vitest';
import { tabsFor } from '../tabs.js';
import { chatLinksFor, sideMenuFor, STAFF_MENU, staffMenuFor } from './staff-menu.js';

const tabPaths = (role: 'admin' | 'director' | 'teacher') =>
  tabsFor(role, ROLE_PERMISSIONS[role]).map((t) => t.to);
const keys = (groups: ReturnType<typeof staffMenuFor>) =>
  groups.flatMap((g) => g.items.map((i) => i.key));

describe('Yon panel (T-530): qisqa menyu, qolgani «Boshqa boʻlimlar»da', () => {
  /** «Bugun» va «Oʻquvchilar» — tablardan, menyuda doim birinchi. */
  const TABS = 2;
  const flat = (m: ReturnType<typeof sideMenuFor>) => [
    ...m.daily,
    ...m.groups.flatMap((g) => g.items),
  ];

  it('Director — 15 band, Admin — 13; tartib: kunlik, Kundalik, Pul, Markaz', () => {
    const shown = flat(sideMenuFor(ROLE_PERMISSIONS.director, [])).map((i) => i.key);
    expect(shown).toEqual([
      'chat',
      'attendance',
      'pay',
      'groups',
      'results',
      'tests',
      'calendar',
      'debtors',
      'payments',
      'finance',
      'reports',
      'settings',
      'help',
    ]);
    expect(shown.length + TABS).toBe(15);
    expect(flat(sideMenuFor(ROLE_PERMISSIONS.admin, [])).length + TABS).toBe(13);
  });

  it('T-535: «Testlar» Direktor va Administratorda menyu ichida, pastki menyusi oʻzgarmaydi', () => {
    expect(tabPaths('director')).toEqual([
      '/',
      '/staff/search',
      '/staff/attendance',
      '/staff/finance',
      '/staff/more',
    ]);
    expect(tabPaths('admin')).toEqual([
      '/',
      '/staff/search',
      '/staff/attendance',
      '/staff/pay',
      '/staff/more',
    ]);
    expect(tabPaths('teacher')).toEqual(['/', '/groups', '/tests', '/schedule', '/profile']);
    for (const role of ['director', 'admin'] as const)
      expect(flat(sideMenuFor(ROLE_PERMISSIONS[role], [])).map((i) => i.to)).toContain('/tests');
  });

  it('hech narsa oʻchmaydi: menyu + «Boshqa boʻlimlar» = ruxsatdagi hamma band, takrorsiz', () => {
    for (const permissions of [ROLE_PERMISSIONS.director, ROLE_PERMISSIONS.admin, []]) {
      const m = sideMenuFor(permissions, []);
      const side = [...flat(m), ...m.other].map((i) => i.key);
      expect(new Set(side).size).toBe(side.length);
      expect([...side].sort()).toEqual(keys(staffMenuFor(permissions, [])).sort());
    }
  });
});

describe('MS-06 Koʻproq (T-130)', () => {
  it('Admin: toʻlov tabda — takrorlanmaydi; navbat menyuda; soʻrovlar — ruxsat yoʻq (Q-113)', () => {
    expect(keys(staffMenuFor(ROLE_PERMISSIONS.admin, tabPaths('admin')))).toEqual([
      'groups',
      'results',
      'tests',
      'calendar',
      'debtors',
      'payments',
      'queue',
      'cash',
      'discounts',
      'chat',
      'reports',
      'forecasts',
      'courses',
      'rooms',
      'holidays',
      'assistant',
      'studentView',
      'help',
      'sessions',
      'newStudent',
      'joinRequests',
      'leads',
      'linkRequests',
    ]);
  });

  it('Director: navbat va soʻrovlar menyuda; moliya — tabda (Q-113)', () => {
    expect(keys(staffMenuFor(ROLE_PERMISSIONS.director, tabPaths('director')))).toEqual([
      'groups',
      'results',
      'tests',
      'calendar',
      'pay',
      'debtors',
      'payments',
      'queue',
      'cash',
      'addExpense',
      'payroll',
      'discounts',
      'chat',
      'approvals',
      'reports',
      'forecasts',
      'audit',
      'people',
      'courses',
      'rooms',
      'holidays',
      'settings',
      'assistant',
      'studentView',
      'help',
      'sessions',
      'newStudent',
      'joinRequests',
      'leads',
      'linkRequests',
    ]);
  });

  it('Eʼlonlar va Yetib bormagan — Xabarlar ichida; Xabarlarsiz — menyuda qoladi (egasi, 2026-12-14)', () => {
    const inChat = (p: readonly string[]) => chatLinksFor(p).map((i) => i.key);
    expect(inChat(ROLE_PERMISSIONS.admin)).toEqual(['announcements', 'undelivered', 'botBlocked']);
    expect(inChat(ROLE_PERMISSIONS.director)).toEqual([
      'announcements',
      'undelivered',
      'botBlocked',
    ]);
    const noChat = ['announcement.send', 'student.manage'];
    expect(inChat(noChat)).toEqual([]);
    expect(keys(staffMenuFor(noChat, []))).toEqual(
      expect.arrayContaining(['announcements', 'undelivered', 'botBlocked']),
    );
  });

  it('ruxsatsiz — faqat yordam va sessiyalar; boʻsh boʻlim tushib qoladi', () => {
    expect(keys(staffMenuFor([], []))).toEqual(['help', 'sessions']);
  });

  it('har band yoʻli xodim marshruti, kalitlar takrorlanmaydi', () => {
    expect(STAFF_MENU.every((i) => i.to.startsWith('/staff/') || i.to === '/tests')).toBe(true);
    expect(new Set(STAFF_MENU.map((i) => i.key)).size).toBe(STAFF_MENU.length);
  });

  it('xodim tablari: Bugun, Oʻquvchilar, Davomat, …, Menyu (T-246)', () => {
    expect(tabPaths('admin')).toEqual([
      '/',
      '/staff/search',
      '/staff/attendance',
      '/staff/pay',
      '/staff/more',
    ]);
    expect(tabPaths('director')).toEqual([
      '/',
      '/staff/search',
      '/staff/attendance',
      '/staff/finance',
      '/staff/more',
    ]);
  });

  it('ruxsati yoʻq tab koʻrsatilmaydi', () => {
    expect(tabsFor('admin', []).map((t) => t.to)).toEqual(['/', '/staff/search', '/staff/more']);
  });
});

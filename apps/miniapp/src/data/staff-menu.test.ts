import { ROLE_PERMISSIONS } from '@lg/contracts';
import { describe, expect, it } from 'vitest';
import { tabsFor } from '../tabs.js';
import { chatLinksFor, permittedItems, STAFF_MENU, staffMenuFor } from './staff-menu.js';

const tabPaths = (role: 'admin' | 'director' | 'teacher') =>
  tabsFor(role, ROLE_PERMISSIONS[role]).map((t) => t.to);
const keysOf = (items: readonly { key: string }[]) => items.map((i) => i.key);
const flat = (groups: readonly { items: readonly { key: string }[] }[]) =>
  groups.flatMap((g) => keysOf(g.items));

describe('MS-06 Yana (T-545, Sanjar 2026-12-29)', () => {
  it('direktor: «Yana»da 8 band va «Boshqa imkoniyatlar» — 9 tadan oshmaydi', () => {
    const menu = staffMenuFor(ROLE_PERMISSIONS.director);
    expect(menu.more.map((g) => [g.key, keysOf(g.items)])).toEqual([
      ['inbox', ['chat', 'joinRequests']],
      ['study', ['groups', 'calendar', 'tests', 'results']],
      ['center', ['settings', 'help']],
    ]);
    expect(flat(menu.more).length + 1).toBeLessThanOrEqual(9);
  });

  it('pulga oid bandlar «Moliya»da: administratorda oylik va xarajat yoʻq', () => {
    expect(keysOf(staffMenuFor(ROLE_PERMISSIONS.director).money)).toEqual([
      'pay',
      'payments',
      'payroll',
      'reports',
      'debtors',
      'addExpense',
    ]);
    expect(keysOf(staffMenuFor(ROLE_PERMISSIONS.admin).money)).toEqual([
      'pay',
      'payments',
      'reports',
      'debtors',
    ]);
  });

  it('«Boshqa imkoniyatlar»: Qabul, Pul, Markaz, Nazorat, Yordamchi', () => {
    const { other } = staffMenuFor(ROLE_PERMISSIONS.director);
    expect(other.map((g) => [g.section, keysOf(g.items)])).toEqual([
      ['admission', ['leads', 'linkRequests', 'parentless']],
      ['money', ['queue', 'cash', 'discounts']],
      ['setup', ['people', 'courses', 'rooms', 'holidays']],
      ['control', ['approvals', 'audit']],
      ['self', ['studentView', 'assistant', 'sessions']],
    ]);
  });

  it('hech narsa yoʻqolmaydi va takrorlanmaydi: har ruxsatda hamma band bitta joyda', () => {
    const one = [...new Set(STAFF_MENU.flatMap((i) => i.permission ?? []))].map((p) => [p]);
    for (const permissions of [ROLE_PERMISSIONS.director, ROLE_PERMISSIONS.admin, [], ...one]) {
      const menu = staffMenuFor(permissions);
      const placed = [...flat(menu.more), ...keysOf(menu.money), ...flat(menu.other)];
      // Pastki panelda, «Bugun» tugmasida va «Hisobotlar» ichida turganlari.
      const elsewhere = ['attendance', 'finance', 'newStudent', 'forecasts'];
      expect(new Set(placed).size).toBe(placed.length);
      const all = keysOf(permittedItems(permissions));
      expect([...placed].sort()).toEqual(all.filter((k) => !elsewhere.includes(k)).sort());
      expect(keysOf(menu.all)).toEqual(all);
      // Pulga oid band bor — «Moliya» tabi ham bor.
      const paths = tabsFor('admin', permissions).map((t) => t.to);
      if (menu.money.length > 0) expect(paths).toContain('/staff/finance');
    }
  });

  it('Eʼlonlar va Yetib bormagan — Xabarlar ichida; Xabarlarsiz — menyuda qoladi (egasi, 2026-12-14)', () => {
    const inChat = (p: readonly string[]) => keysOf(chatLinksFor(p));
    const links = ['announcements', 'undelivered', 'botBlocked'];
    expect(inChat(ROLE_PERMISSIONS.admin)).toEqual(links);
    expect(inChat(ROLE_PERMISSIONS.director)).toEqual(links);
    const noChat = ['announcement.send', 'student.manage'];
    expect(inChat(noChat)).toEqual([]);
    expect(flat(staffMenuFor(noChat).other)).toEqual(expect.arrayContaining(links));
  });

  it('ruxsatsiz — faqat yordam va sessiyalar; boʻsh boʻlim tushib qoladi', () => {
    const menu = staffMenuFor([]);
    expect(menu.more.map((g) => g.key)).toEqual(['center']);
    expect(keysOf(menu.all)).toEqual(['help', 'sessions']);
  });

  it('har band yoʻli xodim marshruti, kalitlar takrorlanmaydi', () => {
    expect(STAFF_MENU.every((i) => i.to.startsWith('/staff/') || i.to === '/tests')).toBe(true);
    expect(new Set(STAFF_MENU.map((i) => i.key)).size).toBe(STAFF_MENU.length);
  });
});

describe('Pastki panel (T-545)', () => {
  it('direktor va administrator: Bugun, Oʻquvchilar, Davomat, Moliya, Yana', () => {
    for (const role of ['director', 'admin'] as const)
      expect(tabPaths(role)).toEqual([
        '/',
        '/staff/search',
        '/staff/attendance',
        '/staff/finance',
        '/staff/more',
      ]);
    expect(tabPaths('teacher')).toEqual(['/', '/attendance', '/groups', '/tests', '/profile']);
  });

  it('ruxsati yoʻq tab koʻrsatilmaydi', () => {
    expect(tabsFor('admin', []).map((t) => t.to)).toEqual(['/', '/staff/search', '/staff/more']);
  });
});

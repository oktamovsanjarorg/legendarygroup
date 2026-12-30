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

  it('T-572: «Boshqa imkoniyatlar» — 8 band (Sanjar, 2026-12-30)', () => {
    expect(staffMenuFor(ROLE_PERMISSIONS.director).other.map(keysOf)).toEqual([
      ['leads', 'people', 'courses'],
      ['cash', 'discounts'],
      ['audit', 'studentView', 'assistant'],
    ]);
  });

  /** Boshqa sahifa ichidagi bandlar va oʻsha sahifa ruxsati. */
  const inside = (permissions: readonly string[]) =>
    STAFF_MENU.filter((i) => i.within && permissions.includes(i.within)).map((i) => i.key);

  it('hech narsa yoʻqolmaydi va takrorlanmaydi: har ruxsatda hamma band bitta joyda', () => {
    const one = [...new Set(STAFF_MENU.flatMap((i) => i.permission ?? []))].map((p) => [p]);
    for (const permissions of [ROLE_PERMISSIONS.director, ROLE_PERMISSIONS.admin, [], ...one]) {
      const menu = staffMenuFor(permissions);
      const placed = [...flat(menu.more), ...keysOf(menu.money), ...keysOf(menu.other.flat())];
      // Pastki panelda, «Bugun» tugmasida va boshqa sahifa ichida turganlari.
      const elsewhere = ['attendance', 'finance', 'newStudent', ...inside(permissions)];
      expect(new Set(placed).size).toBe(placed.length);
      const all = keysOf(permittedItems(permissions));
      expect([...placed].sort()).toEqual(all.filter((k) => !elsewhere.includes(k)).sort());
      expect(keysOf(menu.all)).toEqual(all);
      // Pulga oid band bor — «Moliya» tabi ham bor.
      const paths = tabsFor('admin', permissions).map((t) => t.to);
      if (menu.money.length > 0) expect(paths).toContain('/staff/finance');
    }
  });

  it('T-572: soʻrovlar menyuda yoʻq, qidiruvda bor; «Bugun»siz xodimda — menyuda qoladi', () => {
    const requests = ['linkRequests', 'queue', 'approvals'];
    const menu = staffMenuFor(ROLE_PERMISSIONS.director);
    const shown = [...flat(menu.more), ...keysOf(menu.money), ...keysOf(menu.other.flat())];
    expect(shown.filter((k) => requests.includes(k))).toEqual([]);
    expect(keysOf(menu.all)).toEqual(expect.arrayContaining(requests));
    const noToday = ROLE_PERMISSIONS.director.filter((p) => p !== 'stats.operational');
    expect(keysOf(staffMenuFor(noToday).other.flat())).toEqual(expect.arrayContaining(requests));
  });

  it('T-572: Bayramlar — «Kurslar va xonalar» ichida; kursga ruxsati yoʻqda menyuda', () => {
    const other = (p: string[]) => keysOf(staffMenuFor(p).other.flat());
    expect(other(['course.manage', 'lesson.manage'])).toEqual(['courses']);
    expect(other(['lesson.manage'])).toEqual(['holidays']);
  });

  it('Eʼlonlar va Yetib bormagan — Xabarlar ichida; Xabarlarsiz — menyuda qoladi (egasi, 2026-12-14)', () => {
    const inChat = (p: readonly string[]) => keysOf(chatLinksFor(p));
    const links = ['announcements', 'undelivered', 'botBlocked'];
    expect(inChat(ROLE_PERMISSIONS.admin)).toEqual(links);
    expect(inChat(ROLE_PERMISSIONS.director)).toEqual(links);
    const noChat = ['announcement.send', 'student.manage'];
    expect(inChat(noChat)).toEqual([]);
    expect(keysOf(staffMenuFor(noChat).other.flat())).toEqual(expect.arrayContaining(links));
  });

  it('ruxsatsiz — faqat yordam; boʻsh boʻlim tushib qoladi', () => {
    const menu = staffMenuFor([]);
    expect(menu.more.map((g) => g.key)).toEqual(['center']);
    expect(keysOf(menu.all)).toEqual(['help']);
    expect(menu.other).toEqual([]);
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

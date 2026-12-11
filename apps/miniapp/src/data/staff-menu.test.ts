import { ROLE_PERMISSIONS } from '@lg/contracts';
import { describe, expect, it } from 'vitest';
import { tabsFor } from '../tabs.js';
import { STAFF_MENU, staffMenuFor } from './staff-menu.js';

const tabPaths = (role: 'admin' | 'director') =>
  tabsFor(role, ROLE_PERMISSIONS[role]).map((t) => t.to);
const keys = (groups: ReturnType<typeof staffMenuFor>) =>
  groups.flatMap((g) => g.items.map((i) => i.key));

describe('MS-06 Koʻproq (T-130)', () => {
  it('Admin: toʻlov tabda — takrorlanmaydi; navbat menyuda; soʻrovlar — ruxsat yoʻq (Q-113)', () => {
    expect(keys(staffMenuFor(ROLE_PERMISSIONS.admin, tabPaths('admin')))).toEqual([
      'newStudent',
      'leads',
      'linkRequests',
      'results',
      'groups',
      'calendar',
      'holidays',
      'courses',
      'rooms',
      'debtors',
      'payments',
      'queue',
      'cash',
      'discounts',
      'tickets',
      'announcements',
      'undelivered',
      'reports',
      'forecasts',
      'assistant',
      'help',
      'sessions',
    ]);
  });

  it('Director: navbat va soʻrovlar menyuda; moliya — tabda (Q-113)', () => {
    expect(keys(staffMenuFor(ROLE_PERMISSIONS.director, tabPaths('director')))).toEqual([
      'newStudent',
      'leads',
      'linkRequests',
      'results',
      'groups',
      'calendar',
      'holidays',
      'courses',
      'rooms',
      'pay',
      'debtors',
      'payments',
      'queue',
      'cash',
      'addExpense',
      'discounts',
      'payroll',
      'tickets',
      'announcements',
      'undelivered',
      'approvals',
      'reports',
      'forecasts',
      'audit',
      'people',
      'settings',
      'debtReset',
      'assistant',
      'help',
      'sessions',
    ]);
  });

  it('ruxsatsiz — faqat yordam va sessiyalar; boʻsh boʻlim tushib qoladi', () => {
    expect(keys(staffMenuFor([], []))).toEqual(['help', 'sessions']);
  });

  it('har band yoʻli xodim marshruti, kalitlar takrorlanmaydi', () => {
    expect(STAFF_MENU.every((i) => i.to.startsWith('/staff/'))).toBe(true);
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

import { miniappMessages as t } from '@lg/i18n';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from './app.js';
import { inviteShareUrl } from './data/guardian-invite.js';
import { CLOCK, json } from './teacher-flow-helpers.test-util.js';
import { appWebApp, narrow } from './test-webapp.js';

/** T-552: oʻquvchi kartasi — toʻrtta ish, boʻlaklar, sonlar. Bugun — 2026-11-16. */
const h = t.studentHome;
const GUARDIAN = {
  guardianId: 'g1',
  fullName: 'Karimova Zuhra',
  phone: '+998912001001',
  relation: 'mother',
  isPrimary: true,
  notify: true,
  linked: true,
};
const FATHER = { ...GUARDIAN, guardianId: 'g2', fullName: 'Karimov Anvar', phone: '+998912001002' };
const STUDENT = {
  id: 's1',
  code: 7,
  fullName: 'Karimov Bobur',
  phone: '+998901001001',
  archivedAt: null as string | null,
  telegramLinked: true,
  guardians: [GUARDIAN],
};
const SUMMARY = {
  present: 10,
  late: 1,
  marked: 12,
  attendancePct: 91.7,
  homework: { avg: 4, pct: 88.2, count: 3, missing: 0 },
  activity: { avg: null, pct: null, count: 0 },
  tests: { avgPct: null, count: 0, missed: 0 },
  oral: { passed: 0, total: 0 },
};
const INVITE = 'https://t.me/lg_bot?start=gi_abc';
const ALL = [
  'student.view',
  'student.manage',
  'payment.create',
  'billing.view',
  'results.view',
] as const;

function open(o: { student?: Partial<typeof STUDENT>; permissions?: readonly string[] } = {}) {
  const calls: string[] = [];
  const user = { id: 'u1', fullName: 'Ali Valiyev', roles: ['admin'], activeRole: 'admin' };
  const permissions = o.permissions ?? ALL;
  const student = { ...STUDENT, ...o.student };
  const results = {
    student: { id: 's1', code: 7, fullName: student.fullName },
    from: '',
    to: '',
    groups: [],
    overall: SUMMARY,
  };
  const replies: Record<string, unknown> = {
    '/auth/telegram': { next: 'done', accessToken: 't', user },
    '/auth/me': { ...user, phone: '+998901112233', permissions },
    '/students/s1': student,
    '/students/s1/enrollments': [],
    '/billing/ledger/s1/summary': {
      balance: '-800000',
      totalDebt: '800000',
      totalAdvance: '0',
      billingPending: false,
      paidMonths: null,
    },
    '/billing/invoices': [{ id: 'i1', period: '2026-11', total: '800000', status: 'open' }],
    '/billing/payments': [],
    '/attendance/history': [],
    '/results/student': results,
    '/students/s1/guardian-invite': { url: INVITE, expiresAt: '' },
    '/students/s1/telegram-unlink': { success: true },
  };
  vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
    const path = String(url).replace('/api', '').split('?')[0] ?? '';
    calls.push(`${init?.method ?? 'GET'} ${path}`);
    return path in replies ? json(200, replies[path]) : json(404, { code: 'NOT_FOUND' });
  });
  narrow();
  const wa = appWebApp({ startParam: 'stu_s1' });
  render(<App webApp={wa} clock={CLOCK} />);
  return { wa, calls };
}
const button = (name: string | RegExp) => screen.findByRole('button', { name });
const tab = (name: string) => screen.findByRole('radio', { name });

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('Oʻquvchi kartasi (T-552)', () => {
  it('sonlar serverdan; qarz va oy bosilsa — hisobi', async () => {
    open();
    expect(await screen.findByText('91,7%')).toBeTruthy();
    expect(screen.getByText(`${h.attendance} · 11/12`)).toBeTruthy();
    expect(screen.getByText('88,2%')).toBeTruthy();
    expect((await button(/Noy.*800.*toʻlanmagan/)).className).toContain('bg-danger-bg');
    fireEvent.click(await button(/soʻm qarz.*800\s000/));
    expect(await screen.findByText(t.staffFinance.invoices)).toBeTruthy();
    expect(screen.getByRole('heading', { level: 1, name: 'Karimov Bobur' })).toBeTruthy();
  });

  it('boʻlaklar: tepasi oʻzgarmaydi, ismi takrorlanmaydi', async () => {
    open();
    fireEvent.click(await tab(h.tabs.results));
    await waitFor(async () =>
      expect((await tab(h.tabs.results)).getAttribute('aria-checked')).toBe('true'),
    );
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(await button(h.actions.pay)).toBeTruthy();
    fireEvent.click(await tab(h.tabs.overview));
    expect(await screen.findByText(h.parents)).toBeTruthy();
  });

  it('qoʻngʻiroq: bitta ota-ona — darrov; ikkita — kimga deb soʻraydi; yoʻq — oʻquvchining oʻzi', async () => {
    open();
    const link = () => screen.findByRole('link', { name: h.actions.call });
    expect((await link()).getAttribute('href')).toBe('tel:+998912001001');
    cleanup();
    open({ student: { guardians: [] } });
    expect((await link()).getAttribute('href')).toBe('tel:+998901001001');
    cleanup();
    open({ student: { guardians: [GUARDIAN, FATHER] } });
    fireEvent.click(await button(h.actions.call));
    const sheet = within(await screen.findByRole('dialog', { name: h.callWhom }));
    expect(sheet.getAllByRole('link').map((a) => a.getAttribute('href'))).toEqual([
      'tel:+998912001001',
      'tel:+998912001002',
    ]);
  });

  it('taklif: avval havola va muddati, keyin Telegramda yuboriladi', async () => {
    const { wa, calls } = open();
    fireEvent.click(await button(h.actions.invite));
    const sheet = within(await screen.findByRole('dialog', { name: h.inviteTitle }));
    expect(await sheet.findByText(INVITE)).toBeTruthy();
    expect(sheet.getByText(t.guardianInvite.link)).toBeTruthy();
    expect(wa.links).toEqual([]);
    fireEvent.click(sheet.getByRole('button', { name: h.inviteShare }));
    expect(wa.links).toEqual([inviteShareUrl(INVITE)]);
    expect(calls.filter((c) => c.startsWith('POST /students'))).toHaveLength(1);
  });

  it('tahrirlash pastida «Telegramdan uzish»', async () => {
    const { calls } = open();
    fireEvent.click(await button(h.actions.edit));
    fireEvent.click(await button(h.unlink));
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: h.unlink }));
    await waitFor(() => expect(calls).toContain('POST /students/s1/telegram-unlink'));
  });

  it('arxivda: belgisi bor, toʻlov, taklif va tahrir yoʻq', async () => {
    open({ student: { archivedAt: '2026-11-01T00:00:00Z' } });
    expect(await screen.findByText(t.studentCard.archived)).toBeTruthy();
    for (const name of [h.actions.pay, h.actions.invite, h.actions.edit])
      expect(screen.queryByRole('button', { name })).toBeNull();
    expect(await button(t.studentCard.restore)).toBeTruthy();
  });

  it('ruxsati yoʻq xodim: toʻlov, tahrir va boʻlaklar koʻrinmaydi, hisob soʻralmaydi', async () => {
    const { calls } = open({ permissions: ['student.view'] });
    expect(await screen.findByText(h.parents)).toBeTruthy();
    expect(screen.queryByRole('button', { name: h.actions.pay })).toBeNull();
    expect(screen.queryByRole('button', { name: h.actions.edit })).toBeNull();
    expect(screen.queryByRole('radiogroup')).toBeNull();
    expect(calls).not.toContain('GET /billing/invoices');
  });
});

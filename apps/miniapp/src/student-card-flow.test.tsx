import { miniappMessages as t } from '@lg/i18n';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from './app.js';
import { shareTextFor, shareUrl } from './data/invites.js';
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
const SELF = 'https://t.me/lg_bot?start=st_' + 'B'.repeat(32);
const ALL = [
  'student.view',
  'student.manage',
  'payment.create',
  'billing.view',
  'results.view',
] as const;

const ENROLLMENT = {
  id: 'e1',
  studentId: 's1',
  group: { id: 'g1', name: 'Matematika 9' },
  startDate: '2026-11-15',
  endDate: null,
  endReason: null,
  discountPercent: null,
  state: 'active',
  freezes: [],
};
interface Opts {
  student?: Partial<typeof STUDENT>;
  permissions?: readonly string[];
  enrollments?: readonly unknown[];
}

function open(o: Opts = {}) {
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
    '/students/s1/enrollments': o.enrollments ?? [],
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
    '/students/s1/self-invite': { url: SELF, expiresAt: '' },
    '/invite-sheets/send': { status: 'queued', count: 1 },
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
const NAME = 'Karimov Bobur';
const v = t.invites;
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

  it('T-558 taklif: QR koʻrinadi; «Ota-onasi» va «Oʻzi»ning havolasi boshqa, qaytsa — oʻsha', async () => {
    const { wa, calls } = open();
    fireEvent.click(await button(h.actions.invite));
    const sheet = within(await screen.findByRole('dialog', { name: v.title }));
    expect(await sheet.findByRole('img', { name: v.qr.replace('{name}', NAME) })).toBeTruthy();
    expect(wa.links).toEqual([]);
    fireEvent.click(sheet.getByRole('button', { name: v.send }));
    expect(wa.links).toEqual([shareUrl(INVITE, shareTextFor('guardian'))]);
    fireEvent.click(sheet.getByRole('radio', { name: v.student }));
    await sheet.findByText(v.studentRule);
    fireEvent.click(await sheet.findByRole('button', { name: v.send }));
    expect(wa.links[1]).toBe(shareUrl(SELF, shareTextFor('student')));
    fireEvent.click(sheet.getByRole('radio', { name: v.guardian }));
    expect(calls.filter((c) => c.startsWith('POST /students'))).toEqual([
      'POST /students/s1/guardian-invite',
      'POST /students/s1/self-invite',
    ]);
    fireEvent.click(sheet.getByRole('button', { name: new RegExp(v.print) }));
    expect(await sheet.findByText(v.printed.replace('{n}', '1'))).toBeTruthy();
  });

  it('T-558: QR bosilsa — butun ekranga; Esc faqat uni yopadi', async () => {
    open();
    fireEvent.click(await button(h.actions.invite));
    const label = v.qr.replace('{name}', NAME);
    fireEvent.click(await screen.findByRole('button', { name: label }));
    expect(screen.getByRole('dialog', { name: NAME })).toBeTruthy();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('dialog', { name: NAME })).toBeNull();
    expect(screen.getByRole('dialog', { name: v.title })).toBeTruthy();
  });

  it('tahrirlash pastida «Telegramdan uzish»', async () => {
    const { calls } = open();
    fireEvent.click(await button(h.actions.edit));
    fireEvent.click(await button(new RegExp(h.unlink)));
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: h.unlink }));
    await waitFor(() => expect(calls).toContain('POST /students/s1/telegram-unlink'));
  });

  it('T-626: Telegram «Orqaga» avval oynani yopadi, sahifada qoladi', async () => {
    const { wa } = open();
    fireEvent.click(await button(h.actions.invite));
    await screen.findByRole('dialog');
    act(() => wa.BackButton.click());
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(await screen.findByText('91,7%')).toBeTruthy();
  });

  it('T-626: tahrir saqlangach «Orqaga» bir bosishda kartadan chiqadi', async () => {
    const { wa } = open();
    fireEvent.click(await button(h.actions.edit));
    await button(new RegExp(h.unlink));
    act(() => wa.MainButton.click());
    expect(await screen.findByText('91,7%')).toBeTruthy();
    act(() => wa.BackButton.click());
    await waitFor(() => expect(screen.queryByText('91,7%')).toBeNull());
  });

  it('T-626: guruh oynasi «Orqaga» bilan kartaga yopiladi va qayta ochilmaydi', async () => {
    const { wa } = open({ enrollments: [ENROLLMENT] });
    fireEvent.click(await button(/Matematika 9/));
    await screen.findByRole('dialog');
    act(() => wa.BackButton.click());
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    act(() => wa.BackButton.click());
    await waitFor(() => expect(screen.queryByText('91,7%')).toBeNull());
    expect(screen.queryByRole('dialog')).toBeNull();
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

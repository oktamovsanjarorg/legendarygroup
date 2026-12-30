import { miniappMessages as t } from '@lg/i18n';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from './app.js';
import { CLOCK, json } from './teacher-flow-helpers.test-util.js';
import { appWebApp, narrow } from './test-webapp.js';

/** T-566: «Oʻquvchilar» — butun ilova ichida, server javoblari bilan. */
const c = t.students;
const G1 = { id: 'g1', name: 'Kimyo (1-guruh )' };
const G2 = { id: 'g2', name: 'Kimyo(2-guruh)' };
const row = (id: string, code: number, fullName: string, over: object = {}) => ({
  id,
  code,
  fullName,
  birthDate: null,
  phone: null,
  archivedAt: null,
  groups: [G1],
  frozen: false,
  guardian: { fullName: 'Ota', phone: `+99890111${code}` },
  course: 'Kimyo',
  telegram: true,
  guardianTelegram: true,
  ...over,
});
const PAGE1 = [
  row('s1', 1001, 'Aliyev Jasur'),
  row('s2', 1002, 'Boboyeva Rayhona', { telegram: false, guardianTelegram: false }),
];
const PAGE2 = [row('s3', 1003, 'Eshonqulov Temur', { groups: [G2] })];
const OLD = row('s9', 1009, 'Eski Oʻquvchi', { archivedAt: '2026-10-01T00:00:00Z', groups: [] });

function students(q: URLSearchParams) {
  if (q.get('q') === '+998997776655') return { items: PAGE2, nextCursor: null };
  if (q.get('status') === 'archived') return { items: [OLD], nextCursor: null };
  return q.has('cursor')
    ? { items: PAGE2, nextCursor: null }
    : { items: PAGE1, nextCursor: 'next' };
}

function open(permissions = ['student.view', 'student.manage', 'billing.view']) {
  const calls: string[] = [];
  const user = { id: 'u1', fullName: 'Admin', roles: ['admin'], activeRole: 'admin' };
  const replies: Record<string, (q: URLSearchParams) => unknown> = {
    '/auth/telegram': () => ({ next: 'done', accessToken: 't', user }),
    '/auth/me': () => ({ ...user, phone: '+998901112233', permissions }),
    '/students': students,
    '/students/counts': (q) => ({ active: q.has('q') ? 0 : 3, noGroup: 0, archived: 1 }),
    '/billing/debtors': () => ({
      items: [{ id: 's3', debt: '1300000', overdueDays: 46 }],
      nextCursor: null,
    }),
    '/attendance/month-summary': () => ({ items: [{ studentId: 's1', absent: 2, late: 0 }] }),
    '/groups': () => [],
    '/students/s2/guardian-invite': () => ({
      url: 'https://t.me/lg_bot?start=gi_x',
      expiresAt: '',
    }),
  };
  vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
    const [path = '', query = ''] = String(url).replace('/api', '').split('?');
    calls.push(`${init?.method ?? 'GET'} ${path}`);
    const reply = replies[path];
    return reply ? json(200, reply(new URLSearchParams(query))) : json(404, { code: 'NOT_FOUND' });
  });
  narrow();
  const wa = appWebApp();
  render(<App webApp={wa} clock={CLOCK} />);
  return { wa, calls };
}
const tab = async () =>
  fireEvent.click(await screen.findByRole('button', { name: t.stabs.students }));
const type = (value: string) =>
  fireEvent.change(screen.getByPlaceholderText(t.search.placeholder), { target: { value } });

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('Oʻquvchilar (T-566)', () => {
  it('hamma sahifalar yigʻiladi; qarz va kelmagani qatorda', async () => {
    open();
    await tab();
    expect(await screen.findByRole('radio', { name: 'Hammasi 3' })).toBeTruthy();
    expect(screen.getByRole('radio', { name: '1-guruh 2' })).toBeTruthy();
    expect(await screen.findByText('2 ta kelmadi')).toBeTruthy();
    expect(await screen.findByText(/^1\s300\s000$/)).toBeTruthy();
    expect(screen.getByRole('button', { name: `${c.marks.debt} 1` })).toBeTruthy();
  });

  it('«Orqaga» — oʻsha tanlov; tabdan qayta kirilsa — toza', async () => {
    const { wa } = open();
    await tab();
    fireEvent.click(await screen.findByRole('button', { name: `${c.marks.debt} 1` }));
    expect(screen.queryByText('Aliyev Jasur')).toBeNull();
    fireEvent.click(screen.getByText('Eshonqulov Temur'));
    await waitFor(() => expect(screen.queryByPlaceholderText(t.search.placeholder)).toBeNull());
    act(() => wa.BackButton.click());
    expect(await screen.findByText('Eshonqulov Temur')).toBeTruthy();
    expect(screen.queryByText('Aliyev Jasur')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: t.stabs.today }));
    await tab();
    expect(await screen.findByText('Aliyev Jasur')).toBeTruthy();
  });

  it('ikkinchi ota-onaning toʻliq raqami; topilmasa — arxivdagisi', async () => {
    open();
    await tab();
    await screen.findByText('Aliyev Jasur');
    type('99 777 66 55');
    expect(await screen.findByText('Eshonqulov Temur')).toBeTruthy();
    expect(screen.queryByText('Aliyev Jasur')).toBeNull();
    type('eski');
    fireEvent.click(await screen.findByText(c.archiveFound.replace('{n}', '1')));
    expect(await screen.findByText('Eski Oʻquvchi')).toBeTruthy();
  });

  it('«Ulash» — taklif oynasi, havola bir marta yaratiladi', async () => {
    const { calls } = open();
    await tab();
    fireEvent.click(
      await screen.findByRole('button', {
        name: c.inviteLabel.replace('{name}', 'Boboyeva Rayhona'),
      }),
    );
    const qr = t.invites.qr.replace('{name}', 'Boboyeva Rayhona');
    expect(await screen.findByRole('img', { name: qr })).toBeTruthy();
    expect(calls.filter((x) => x.startsWith('POST /students/s2'))).toHaveLength(1);
  });

  it('ruxsat yoʻq: «Yangi» ham, qarz soʻrovi ham yoʻq', async () => {
    const { calls } = open(['student.view']);
    await tab();
    await screen.findByText('Aliyev Jasur');
    expect(screen.queryByRole('button', { name: c.addLabel })).toBeNull();
    expect(calls).not.toContain('GET /billing/debtors');
  });
});

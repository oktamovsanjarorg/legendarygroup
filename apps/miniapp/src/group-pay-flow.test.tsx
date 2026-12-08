import { miniappMessages as t } from '@lg/i18n';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from './app.js';
import { appWebApp } from './test-webapp.js';
import { CLOCK, json } from './teacher-flow-helpers.test-util.js';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const admin = {
  id: 'u1',
  fullName: 'Admin',
  phone: '+998901112233',
  roles: ['admin'],
  activeRole: 'admin',
};
const GROUPS = [
  { id: 'g1', name: 'MAT-1' },
  { id: 'g2', name: 'ENG-2' },
];
const LIST = {
  group: { id: 'g1', name: 'MAT-1' },
  period: '2026-11',
  rows: [
    {
      studentId: 's1',
      fullName: 'Aziz Toʻlagan',
      code: 10001,
      phone: null,
      due: '400000',
      paid: '400000',
      status: 'paid',
      toClose: '0',
    },
    {
      studentId: 's2',
      fullName: 'Vali Qarzdor',
      code: 10002,
      phone: null,
      due: '400000',
      paid: '0',
      status: 'unpaid',
      toClose: '800000',
    },
  ],
  totals: { paidCount: 1, billedCount: 2, debtorCount: 1, collected: '400000' },
};

function stub() {
  const calls: { method: string; path: string; body: unknown; key: string | null }[] = [];
  vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
    const path = String(url).replace('/api', '');
    const method = init?.method ?? 'GET';
    const headers = new Headers(init?.headers);
    calls.push({
      method,
      path,
      body: init?.body ? JSON.parse(String(init.body)) : null,
      key: headers.get('idempotency-key'),
    });
    if (path === '/auth/telegram')
      return json(200, { next: 'done', accessToken: 't', user: admin });
    if (path === '/auth/me')
      return json(200, {
        ...admin,
        permissions: ['payment.create', 'billing.view', 'student.view'],
      });
    if (path === '/groups?status=current') return json(200, GROUPS);
    if (path.startsWith('/billing/group-payments?')) return json(200, LIST);
    if (path === '/billing/payments' && method === 'POST')
      return json(201, { id: 'p1', receiptNumber: 'LG-2026-000042' });
    return json(404, { code: 'NOT_FOUND' });
  });
  return calls;
}

describe('T-225 Toʻlovlar: guruh → roʻyxat → «Toʻladi»', () => {
  it('birinchi guruh va joriy oy; toʻlaganda tugma yoʻq; «Toʻladi» → tasdiq → bitta toʻlov', async () => {
    const calls = stub();
    const wa = appWebApp();
    render(<App webApp={wa} clock={CLOCK} />);
    fireEvent.click((await screen.findAllByText(t.stabs.pay))[0]!);
    expect(await screen.findByText('Vali Qarzdor')).toBeTruthy();
    const list = calls.find((c) => c.path.startsWith('/billing/group-payments?'));
    expect(list?.path).toContain('groupId=g1');
    expect(list?.path).toContain('period=2026-11');
    expect(screen.getByText('1 / 2')).toBeTruthy();

    const payButtons = screen.getAllByRole('button', { name: /Toʻladi ·/ });
    expect(payButtons).toHaveLength(1);
    fireEvent.click(payButtons[0]!);
    fireEvent.click(await screen.findByRole('button', { name: t.groupPay.confirm }));
    await waitFor(() => expect(screen.getByText(/LG-2026-000042/)).toBeTruthy());
    const posts = calls.filter((c) => c.path === '/billing/payments');
    expect(posts).toHaveLength(1);
    expect(posts[0]?.body).toEqual({ studentId: 's2', amount: '800000', method: 'cash' });
    expect(posts[0]?.key).toBeTruthy();
  });

  it('«Boshqa summa» — toʻliq formaga (MS-07)', async () => {
    stub();
    render(<App webApp={appWebApp()} clock={CLOCK} />);
    fireEvent.click((await screen.findAllByText(t.stabs.pay))[0]!);
    fireEvent.click(await screen.findByRole('button', { name: /Toʻladi ·/ }));
    fireEvent.click(await screen.findByRole('button', { name: t.groupPay.otherAmount }));
    await waitFor(() => expect(screen.queryByText(t.groupPay.title)).toBeNull());
  });
});

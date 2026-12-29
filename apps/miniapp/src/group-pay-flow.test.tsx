import { miniappMessages as t } from '@lg/i18n';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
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
      olderDebt: '0',
      debtPeriods: [],
      advance: '0',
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
      olderDebt: '400000',
      debtPeriods: ['2026-10', '2026-11'],
      advance: '0',
    },
    {
      studentId: 's3',
      fullName: 'Erta Toʻlagan',
      code: 10003,
      phone: null,
      due: '0',
      paid: '0',
      status: 'none',
      toClose: '0',
      olderDebt: '0',
      debtPeriods: [],
      advance: '600000',
    },
  ],
  totals: { paidCount: 1, billedCount: 2, debtorCount: 1, collected: '400000' },
};

const GETS: Record<string, unknown> = {
  '/auth/telegram': { next: 'done', accessToken: 't', user: admin },
  '/auth/me': { ...admin, permissions: ['payment.create', 'billing.view', 'student.view'] },
  '/groups?status=current': GROUPS,
};

function stub(failFirstPay = false, listGate: () => Promise<void> = async () => undefined) {
  let fail = failFirstPay;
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
    if (path in GETS) return json(200, GETS[path]);
    if (path.startsWith('/billing/group-payments?')) {
      await listGate();
      return json(200, LIST);
    }
    if (path === '/billing/payments' && method === 'POST') {
      const failed = fail;
      fail = false;
      return failed
        ? json(500, { code: 'INTERNAL_ERROR' })
        : json(201, { id: 'p1', receiptNumber: 'LG-2026-000042' });
    }
    return json(404, { code: 'NOT_FOUND' });
  });
  return calls;
}

describe('T-225 Toʻlovlar: guruh → roʻyxat → «Toʻladi»', () => {
  it('birinchi guruh va joriy oy; toʻlaganda tugma yoʻq; «Toʻladi» → tasdiq → bitta toʻlov', async () => {
    const calls = stub();
    const wa = appWebApp();
    render(<App webApp={wa} clock={CLOCK} />);
    fireEvent.click((await screen.findAllByText(t.staffMore.items.pay))[0]!);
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

  it('T-530: ikki oylik qarz — oylar nomi qatorda ham, tasdiqda ham aytiladi', async () => {
    stub();
    render(<App webApp={appWebApp()} clock={CLOCK} />);
    fireEvent.click((await screen.findAllByText(t.staffMore.items.pay))[0]!);
    expect(await screen.findAllByText('oktabr va noyabr uchun')).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: /Toʻladi ·/ }));
    await screen.findByRole('button', { name: t.groupPay.confirm });
    expect(screen.getAllByText('oktabr va noyabr uchun')).toHaveLength(2);
  });

  it('T-530: qarzdor birinchi, keyin toʻlagan, oxirida hisobi yoʻq', async () => {
    stub();
    render(<App webApp={appWebApp()} clock={CLOCK} />);
    fireEvent.click((await screen.findAllByText(t.staffMore.items.pay))[0]!);
    await screen.findByText('Vali Qarzdor');
    const names = screen
      .getAllByText(/^(Aziz Toʻlagan|Vali Qarzdor|Erta Toʻlagan)$/)
      .map((e) => e.textContent);
    expect(names).toEqual(['Vali Qarzdor', 'Aziz Toʻlagan', 'Erta Toʻlagan']);
  });

  it('«Boshqa summa» — toʻliq formaga (MS-07)', async () => {
    stub();
    render(<App webApp={appWebApp()} clock={CLOCK} />);
    fireEvent.click((await screen.findAllByText(t.staffMore.items.pay))[0]!);
    fireEvent.click(await screen.findByRole('button', { name: /Toʻladi ·/ }));
    fireEvent.click(await screen.findByRole('button', { name: t.groupPay.otherAmount }));
    await waitFor(() =>
      expect(screen.queryByRole('heading', { name: t.groupPay.title })).toBeNull(),
    );
  });

  it('T-240: hisobsiz oʻquvchi — avansi koʻrinadi, «Toʻlov» toʻliq formani ochadi', async () => {
    stub();
    render(<App webApp={appWebApp()} clock={CLOCK} />);
    fireEvent.click((await screen.findAllByText(t.staffMore.items.pay))[0]!);
    expect(await screen.findByText(/Oldindan toʻlangan: 600/)).toBeTruthy();
    const row = screen.getByText('Erta Toʻlagan').closest('li')!;
    fireEvent.click(within(row).getByRole('button', { name: t.groupPay.payAny }));
    await waitFor(() =>
      expect(screen.queryByRole('heading', { name: t.groupPay.title })).toBeNull(),
    );
  });

  it('BR-11: toʻlovdan keyin roʻyxat yangilanguncha «Toʻladi» band — ikkinchi toʻlov ketmaydi', async () => {
    let release = () => {};
    let gate = Promise.resolve();
    const calls = stub(false, () => gate);
    render(<App webApp={appWebApp()} clock={CLOCK} />);
    fireEvent.click((await screen.findAllByText(t.staffMore.items.pay))[0]!);
    const button = () => screen.getByRole<HTMLButtonElement>('button', { name: /Toʻladi ·/ });
    await screen.findByText('Vali Qarzdor');
    gate = new Promise((resolve) => (release = resolve));
    fireEvent.click(button());
    fireEvent.click(await screen.findByRole('button', { name: t.groupPay.confirm }));
    // Toʻlov oʻtdi, qator esa hali eski: qayta bosib boʻlmaydi
    await screen.findByText(/LG-2026-000042/);
    expect(button().disabled).toBe(true);
    release();
    await waitFor(() => expect(button().disabled).toBe(false));
    expect(calls.filter((c) => c.path === '/billing/payments')).toHaveLength(1);
  });

  it('BR-11: xatodan keyin qayta bosish — oʻsha kalit; muvaffaqiyatdan keyin — yangisi', async () => {
    const calls = stub(true);
    render(<App webApp={appWebApp()} clock={CLOCK} />);
    fireEvent.click((await screen.findAllByText(t.staffMore.items.pay))[0]!);
    const posts = () => calls.filter((c) => c.path === '/billing/payments');
    for (const n of [1, 2, 3]) {
      const button = await screen.findByRole('button', { name: /Toʻladi ·/ });
      await waitFor(() => expect((button as HTMLButtonElement).disabled).toBe(false));
      fireEvent.click(button);
      fireEvent.click(await screen.findByRole('button', { name: t.groupPay.confirm }));
      await waitFor(() => expect(posts()).toHaveLength(n));
    }
    const [a, b, c] = posts().map((x) => x.key);
    expect(b).toBe(a);
    expect(c).not.toBe(a);
  });
});

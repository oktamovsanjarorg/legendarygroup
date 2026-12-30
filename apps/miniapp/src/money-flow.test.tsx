import { miniappMessages as t } from '@lg/i18n';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { App } from './app.js';
import { pnl } from './screens/staff/work-mock.js';
import { appWebApp, narrow } from './test-webapp.js';
import { CLOCK, json } from './teacher-flow-helpers.test-util.js';

// Sahifa kodi oldindan yuklanadi: sekin CI da birinchi test shuni kutib qolmasin
beforeAll(() => import('./bundles/staff.js'), 30_000);
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const debtor = (n: number, over = {}) => ({
  id: `d${n}`,
  name: `Qarzdor ${n}`,
  code: `LG-1000${n}`,
  group: '9-A',
  debt: '800000',
  overdueDays: 16,
  lastPayment: null,
  reminders: 0,
  critical: true,
  guardian: { name: `Ona ${n}`, phone: '+998901234567' },
  canRemind: true,
  remindedToday: false,
  receiptPending: false,
  archived: false,
  ...over,
});
const DEBTORS = {
  items: [1, 2, 3, 4].map((n) => debtor(n)),
  totalDebt: '3200000',
  count: 4,
  unreachableCount: 0,
  bucketCounts: { all: 4, d0_7: 0, d8_30: 4, d30: 0 },
  nextCursor: null,
};
const NOBODY = { ...DEBTORS, items: [], totalDebt: '0', count: 0 };
const PREVIEW = {
  items: ['d1', 'd2'].map((id, i) => ({
    studentId: id,
    name: `Qarzdor ${i + 1}`,
    guardian: `Ona ${i + 1}`,
    debt: '800000',
    receiptPending: false,
    text: `Hurmatli ota-ona! Qarzdor ${i + 1} boʻyicha toʻlanmagan summa: 800 000 soʻm.`,
  })),
  remindedToday: 2,
};
const USER = {
  id: 'u1',
  fullName: 'Xodim',
  phone: '+998901112233',
  roles: ['admin'],
  activeRole: 'admin',
};
const ADMIN = ['payment.create', 'payment.review', 'billing.view', 'student.view'];
const DIRECTOR = [...ADMIN, 'finance.view', 'expense.manage', 'payroll.manage'];

async function openMoney(
  permissions: string[],
  reply: () => Response = () => json(500, {}),
  debtors: unknown = DEBTORS,
) {
  const calls: { method: string; path: string; body: unknown }[] = [];
  const get = (path: string): Response => {
    if (path === '/auth/me') return json(200, { ...USER, permissions });
    if (path === '/auth/telegram') return json(200, { next: 'done', accessToken: 't', user: USER });
    if (path.startsWith('/finance/pnl')) return json(200, { ...pnl, payrollPending: true });
    if (path.startsWith('/expenses')) return json(200, []);
    if (path.startsWith('/billing/debtors/remind-preview')) return json(200, PREVIEW);
    if (path.startsWith('/billing/debtors')) return json(200, debtors);
    return json(404, { code: 'NOT_FOUND' });
  };
  vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
    const path = String(url).replace('/api', '');
    const method = init?.method ?? 'GET';
    calls.push({ method, path, body: init?.body ? JSON.parse(String(init.body)) : null });
    return method === 'GET' || path === '/auth/telegram' ? get(path) : reply();
  });
  narrow();
  render(<App webApp={appWebApp()} clock={CLOCK} />);
  fireEvent.click((await screen.findAllByText(t.fin.title))[0]!);
  await screen.findByText(debtors === NOBODY ? t.debtors.empty : 'Qarzdor 1');
  return { calls, sent: () => calls.filter((c) => c.path === '/billing/debtors/remind') };
}
const press = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));

describe('Moliya (T-561)', () => {
  it('direktor: tushum, foyda «oyliklarsiz»; qarzdorlar — uchtasi va «Hammasi N»', async () => {
    await openMoney(DIRECTOR);
    expect(await screen.findByText(t.fin.netNoPayroll)).toBeTruthy();
    expect(screen.getByText('Qarzdor 3')).toBeTruthy();
    expect(screen.queryByText('Qarzdor 4')).toBeNull();
    // Oʻtgan oyda bugungi qarz koʻrsatilmaydi
    press(t.staffKit.prevMonth);
    await waitFor(() => expect(screen.queryByText('Qarzdor 1')).toBeNull());
    press(t.staffKit.nextMonth);
    press('Hammasi 4');
    expect(await screen.findByText('Botda bor · 4')).toBeTruthy();
  });

  it('FR-FIN-3: administrator foydani koʻrmaydi — soʻrov ham ketmaydi', async () => {
    const { calls } = await openMoney(ADMIN);
    expect(screen.queryByText(t.fin.net)).toBeNull();
    expect(screen.queryByText(t.fin.revenue)).toBeNull();
    expect(calls.some((c) => c.path.startsWith('/finance') || c.path.startsWith('/expenses'))).toBe(
      false,
    );
  });

  it('T-582: administrator — qarz kartasi va 6 tagacha qarzdor', async () => {
    const items = [1, 2, 3, 4, 5, 6, 7].map((n) => debtor(n));
    await openMoney(ADMIN, undefined, { ...DEBTORS, items, count: 7 });
    expect(screen.getByText(t.debtors.owed)).toBeTruthy();
    expect(screen.getByText(t.debtors.people)).toBeTruthy();
    expect(screen.getByRole('heading', { name: t.debtors.title })).toBeTruthy();
    expect(screen.getByText('Qarzdor 6')).toBeTruthy();
    expect(screen.queryByText('Qarzdor 7')).toBeNull();
    expect(screen.getAllByText('9-A · 16 kun')).toHaveLength(6);
  });

  it('T-582: qarzdor yoʻq — kartada 0 va boʻsh holat', async () => {
    await openMoney(ADMIN, undefined, NOBODY);
    expect(screen.getByText(t.debtors.people)).toBeTruthy();
    expect(screen.getAllByText('0')).toHaveLength(2);
  });

  it('«Toʻladi» — darrov yozmaydi, umumiy toʻlov oynasini ochadi', async () => {
    const { calls } = await openMoney(ADMIN);
    press(`${t.debtors.pay}: Qarzdor 1`);
    expect(await screen.findByRole('dialog', { name: t.payPanel.label })).toBeTruthy();
    expect(calls.some((c) => c.method === 'POST' && c.path === '/billing/payments')).toBe(false);
  });

  it('BR-21: «N kishiga eslatish» — avval matn va kimlarga, keyin bir marta yuboriladi', async () => {
    const { sent } = await openMoney(ADMIN, () => json(200, { sent: 1, skipped: 1 }));
    press('Hammasi 4');
    fireEvent.click(await screen.findByRole('button', { name: '2 kishiga eslatish' }));
    const dialog = within(await screen.findByRole('dialog', { name: t.debtors.remind }));
    expect(await dialog.findByText(PREVIEW.items[0]!.text)).toBeTruthy();
    expect(dialog.getByText('Ona 2')).toBeTruthy();
    expect(sent()).toHaveLength(0);
    const send = dialog.getByRole('button', { name: 'Yuborish · 2 kishiga' });
    fireEvent.click(send);
    fireEvent.click(send);
    expect(await dialog.findByText('1 kishiga yuborildi')).toBeTruthy();
    expect(dialog.getByText(t.debtors.bulk.skipped.replace('{n}', '1'))).toBeTruthy();
    expect(sent().map((c) => c.body)).toEqual([{ studentIds: ['d1', 'd2'] }]);
  });
});

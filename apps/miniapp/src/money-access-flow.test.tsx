import { miniappMessages as t } from '@lg/i18n';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from './app.js';
import { CLOCK, json } from './teacher-flow-helpers.test-util.js';
import { appWebApp, narrow } from './test-webapp.js';

/** T-625: pulga ruxsati boʻlmagan xodim va Direktorga ketadigan soʻrovlar. Bugun — 2026-11-16. */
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
const STUDENT = {
  id: 's1',
  code: 7,
  fullName: 'Karimov Bobur',
  phone: null,
  archivedAt: null,
  telegramLinked: false,
  guardians: [],
};
const LEDGER = {
  balance: '-103000',
  totalDebt: '103000',
  totalAdvance: '0',
  billingPending: false,
  paidMonths: null,
};

function open(permissions: readonly string[]) {
  const calls: string[] = [];
  const user = { id: 'u1', fullName: 'Ali Valiyev', roles: ['admin'], activeRole: 'admin' };
  const replies: Record<string, unknown> = {
    '/auth/telegram': { next: 'done', accessToken: 't', user },
    '/auth/me': { ...user, phone: '+998901112233', permissions },
    '/students/s1': STUDENT,
    '/students/s1/enrollments': [ENROLLMENT],
    '/billing/discounts': { adminLimitPercent: 10, items: [] },
    '/approvals': { id: 'a1' },
    ...(permissions.includes('billing.view') && { '/billing/ledger/s1/summary': LEDGER }),
  };
  vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
    const path = String(url).replace('/api', '').split('?')[0] ?? '';
    calls.push(`${init?.method ?? 'GET'} ${path}`);
    return path in replies ? json(200, replies[path]) : json(403, { code: 'FORBIDDEN' });
  });
  narrow();
  const wa = appWebApp({ startParam: 'stu_s1' });
  render(<App webApp={wa} clock={CLOCK} />);
  return { wa, calls };
}
const press = async (name: string | RegExp) =>
  fireEvent.click(await screen.findByRole('button', { name }));

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('Pul ruxsatlari (T-625)', () => {
  it('hisobni koʻrishga ruxsati yoʻq xodimda karta ochiladi, puli soʻralmaydi va koʻrinmaydi', async () => {
    const { calls } = open(['student.view', 'student.manage']);
    expect(await screen.findByRole('button', { name: /Matematika 9/ })).toBeTruthy();
    expect(screen.queryByText(t.studentHome.noDebt)).toBeNull();
    expect(screen.queryByText(t.studentHome.debt)).toBeNull();
    expect(calls).not.toContain('GET /billing/ledger/s1/summary');
  });

  it('limitdan katta chegirma: soʻrov ketgach sahifa buzilmaydi, «yuborildi» deyiladi', async () => {
    const { wa, calls } = open([
      'student.view',
      'student.manage',
      'billing.view',
      'discount.grant',
    ]);
    await press(/Matematika 9/);
    await press(new RegExp(t.staffEnroll.discount));
    await press('25%');
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Oʻta muhtoj' } });
    await waitFor(() => expect(wa.MainButton.params.is_active).not.toBe(false));
    act(() => wa.MainButton.click());
    expect(await screen.findByText(t.staffDiscounts.requestSent)).toBeTruthy();
    expect(calls).toContain('POST /approvals');
  });
});

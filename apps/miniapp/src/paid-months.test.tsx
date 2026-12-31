import type { PaidMonthsDto } from '@lg/contracts';
import { miniappMessages as t } from '@lg/i18n';
import { TelegramProvider } from '@lg/ui-tg';
import { createFakeWebApp } from '@lg/ui-tg/testing';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from './app.js';
import { paidRow } from './data/paid-months.js';
import { CHILDREN, TODAY } from './screens/guardian/mock.js';
import { GuardianHomeView } from './screens/guardian/home.js';
import { json } from './teacher-flow-helpers.test-util.js';
import { appWebApp, narrow } from './test-webapp.js';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
const DTO: PaidMonthsDto = {
  status: 'paid',
  from: '2026-12',
  to: '2026-12',
  until: '2026-12-31',
  billed: '650000',
  paid: '650000',
  paymentId: 'p1',
  receiptNumber: 'LG-2026-000123',
};
const noop = () => undefined;
const guardian = (paid: PaidMonthsDto | null, onReceipt = vi.fn()) => {
  const child = { ...CHILDREN[0]!, debt: 0n, months: [], paid: paidRow(paid) };
  render(
    <TelegramProvider webApp={createFakeWebApp()}>
      <GuardianHomeView
        items={[child]}
        selected={child.id}
        today={TODAY}
        nowMs={0}
        onSelect={noop}
        onPay={noop}
        onChat={noop}
        onAbsence={noop}
        onPayments={noop}
        onResults={noop}
        onSchedule={noop}
        onSettings={noop}
        onTest={noop}
        onReceipt={onReceipt}
      />
    </TelegramProvider>,
  );
  return onReceipt;
};

describe('«Dekabr toʻlangan» (T-529)', () => {
  it('matn: bir oy, oldindan bir necha oy, qisman', () => {
    expect(paidRow(DTO)).toMatchObject({
      tone: 'success',
      title: 'Dekabr toʻlangan',
      state: '31-dekabrgacha',
    });
    const ahead = paidRow({ ...DTO, to: '2027-02', until: '2027-02-28', receiptNumber: null });
    expect(ahead).toMatchObject({ title: 'Dekabr — fevral toʻlangan', state: '28-fevralgacha' });
    const part = paidRow({ ...DTO, status: 'partial', until: null, paid: '300000' });
    expect([part?.tone, part?.title]).toEqual(['warning', 'Dekabr qisman toʻlangan']);
    expect(part?.state).toMatch(/^300.000 \/ 650.000/);
    expect(paidRow(null)).toBeNull();
  });

  it('ota-ona: bosilsa — chek; toʻlov yoʻq (bekor qilingan) — qator yoʻq', () => {
    const onReceipt = guardian(DTO);
    fireEvent.click(screen.getByRole('button', { name: /Dekabr toʻlangan/ }));
    expect(onReceipt).toHaveBeenCalledWith('LG-2026-000123');
    cleanup();
    guardian(null);
    expect(screen.queryByText(/toʻlangan/)).toBeNull();
  });

  it('oʻquvchi kartochkasi: qator chiqadi, bosilsa — toʻlov sahifasi (cheki bilan)', async () => {
    const id = '11111111-1111-4111-8111-111111111111';
    const user = {
      id: 'u1',
      fullName: 'A',
      phone: '+998900000000',
      roles: ['admin'],
      activeRole: 'admin',
    };
    const empty = { birthDate: null, phone: null, archivedAt: null, guardian: null };
    const student = {
      ...empty,
      id,
      code: 1,
      fullName: 'Ali Valiyev',
      frozen: false,
      groups: [],
      guardians: [],
    };
    const ledger = { studentId: id, balance: '0', billingPending: false, paidMonths: DTO };
    const asked: string[] = [];
    vi.stubGlobal('fetch', async (url: string) => {
      const path = String(url).replace('/api', '').split('?')[0] ?? '';
      asked.push(path);
      if (path === '/auth/telegram') return json(200, { next: 'done', accessToken: 't', user });
      if (path === '/auth/me')
        return json(200, { ...user, permissions: ['student.view', 'billing.view'] });
      if (path === '/students') return json(200, { items: [student], nextCursor: null });
      if (path === '/billing/balances')
        return json(200, { items: [{ studentId: id, balance: '0' }] });
      if (path === `/students/${id}`) return json(200, student);
      if (path === `/students/${id}/enrollments`) return json(200, []);
      if (path === `/billing/ledger/${id}/summary`) return json(200, ledger);
      return json(404, { code: 'NOT_FOUND' });
    });
    narrow();
    render(<App webApp={appWebApp()} />);
    fireEvent.click(await screen.findByRole('button', { name: t.stabs.students }));
    fireEvent.click(await screen.findByText('Ali Valiyev'));
    fireEvent.click(await screen.findByRole('button', { name: /Dekabr toʻlangan/ }));
    await waitFor(() => expect(asked).toContain('/billing/payments/p1/view'));
  });
});

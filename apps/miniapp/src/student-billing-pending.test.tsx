import { miniappMessages as t } from '@lg/i18n';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { App } from './app.js';
import { json } from './teacher-flow-helpers.test-util.js';
import { appWebApp, narrow } from './test-webapp.js';

const SID = '11111111-1111-4111-8111-111111111111';
const admin = {
  id: 'u1',
  fullName: 'A',
  phone: '+998901112233',
  roles: ['admin'],
  activeRole: 'admin',
};

const student = {
  id: SID,
  code: 1042,
  fullName: 'Ali Valiyev',
  birthDate: null,
  phone: null,
  archivedAt: null,
  groups: [],
  frozen: false,
  guardian: null,
  guardians: [],
};

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it('T-527: yangi oʻquvchi hisobi yozilguncha «Qarz yoʻq» emas; yozilgach qarz oʻzi chiqadi', async () => {
  let asked = 0;
  vi.stubGlobal('fetch', async (url: string) => {
    const path = String(url).replace('/api', '').split('?')[0];
    if (path === '/auth/telegram')
      return json(200, { next: 'done', accessToken: 't', user: admin });
    if (path === '/auth/me')
      return json(200, { ...admin, permissions: ['student.view', 'billing.view'] });
    if (path === '/students') return json(200, { items: [student], nextCursor: null });
    if (path === '/billing/balances')
      return json(200, { items: [{ studentId: SID, balance: '0' }] });
    if (path === `/students/${SID}`) return json(200, student);
    if (path === `/students/${SID}/enrollments`) return json(200, []);
    if (path === `/billing/ledger/${SID}/summary`) {
      asked += 1;
      const debt = asked > 1 ? '103000' : '0';
      return json(200, {
        studentId: SID,
        balance: debt === '0' ? '0' : `-${debt}`,
        totalDebt: debt,
        totalAdvance: '0',
        isCritical: false,
        billingPending: asked === 1,
        paidMonths: null,
      });
    }
    return json(404, { code: 'NOT_FOUND' });
  });
  narrow();
  render(<App webApp={appWebApp()} />);
  fireEvent.click(await screen.findByRole('button', { name: t.stabs.students }));
  fireEvent.click(await screen.findByText('Ali Valiyev'));
  expect(await screen.findByText(t.staffProfile.billing)).toBeTruthy();
  expect(screen.queryByText(t.childHome.settled)).toBeNull();
  expect(await screen.findByText(/^103\s000/, {}, { timeout: 4000 })).toBeTruthy();
  expect(screen.queryByText(t.staffProfile.billing)).toBeNull();
});

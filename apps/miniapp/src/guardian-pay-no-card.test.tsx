import { miniappMessages as t } from '@lg/i18n';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { App } from './app.js';
import { CLOCK, json } from './teacher-flow-helpers.test-util.js';
import { appWebApp } from './test-webapp.js';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const user = {
  id: 'ug1',
  fullName: 'Ota Ona',
  phone: '+998901112233',
  roles: ['guardian'],
  activeRole: 'guardian',
};

it('T-527 (FR-PAY-3): markaz kartasi yoʻq — boʻsh sahifa emas, nima qilish aytiladi', async () => {
  const calls: string[] = [];
  vi.stubGlobal('fetch', async (url: string) => {
    const path = String(url).replace('/api', '');
    calls.push(path);
    if (path === '/auth/telegram') return json(200, { next: 'done', accessToken: 't', user });
    if (path === '/auth/me') return json(200, { ...user, permissions: ['student.view'] });
    if (path.startsWith('/students?')) return json(200, { items: [], nextCursor: null });
    if (path === '/settings/public') return json(200, { paymentCards: [] });
    return json(404, { code: 'NOT_FOUND' });
  });
  render(<App webApp={appWebApp({ startParam: 'pay_3f1c2a9e' })} clock={CLOCK} />);
  expect(await screen.findByText(t.pay.noCard)).toBeTruthy();
  expect(screen.getByText(t.pay.noCardHint)).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: t.pay.askCenter }));
  await waitFor(() => expect(calls).toContain('/chat/me'));
});

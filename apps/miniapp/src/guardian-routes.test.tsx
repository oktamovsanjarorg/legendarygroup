import { miniappMessages as t } from '@lg/i18n';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from './app.js';
import { createAppRouter } from './router.js';
import { CLOCK, json } from './teacher-flow-helpers.test-util.js';
import { appWebApp } from './test-webapp.js';

const user = {
  id: 'ug1',
  fullName: 'Ota Ona',
  phone: '+998901112233',
  roles: ['guardian'],
  activeRole: 'guardian',
};
const child = (id: string, fullName: string) => ({
  id,
  code: 1,
  fullName,
  birthDate: null,
  phone: null,
  archivedAt: null,
  groups: [{ id: 'g1', name: '9-A' }],
  frozen: false,
  guardian: null,
});

let asked: string[] = [];
const serve = (children: unknown[]) =>
  vi.stubGlobal('fetch', async (url: string) => {
    const path = String(url).replace('/api', '');
    asked.push(path);
    if (path === '/auth/telegram') return json(200, { next: 'done', accessToken: 't', user });
    if (path === '/auth/me') return json(200, { ...user, permissions: ['student.view'] });
    if (path.startsWith('/students?')) return json(200, { items: children, nextCursor: null });
    if (/^\/students\/c\d\/lessons\?/.test(path)) return json(200, []);
    if (path.startsWith('/attendance/history')) return json(200, []);
    if (path.startsWith('/grades/history')) return json(200, { grades: [], comments: [] });
    return json(404, { code: 'NOT_FOUND' });
  });

beforeEach(() => {
  asked = [];
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('T-564: ota-ona manzillari', () => {
  it.each([
    ['/more', '/'],
    ['/notifications', '/settings'],
  ])('eski %s ochiq qolgan boʻlsa — %s', async (from, to) => {
    const router = createAppRouter(from);
    await router.load();
    expect(router.state.location.pathname).toBe(to);
  });

  it('bosh sahifa: pastki tab yoʻq; «Jadval» — tanlangan farzandniki; moliya ruxsatisiz qarz yoʻq', async () => {
    serve([child('c1', 'Tursunova Malika'), child('c2', 'Tursunov Sardor')]);
    render(<App webApp={appWebApp()} clock={CLOCK} />);
    expect(await screen.findByRole('heading', { name: 'Tursunova Malika' })).toBeTruthy();
    expect(screen.queryByRole('navigation')).toBeNull();
    expect(screen.queryByRole('button', { name: t.childHome.pay })).toBeNull();
    expect(asked.some((x) => x.startsWith('/billing/'))).toBe(false);

    fireEvent.click(screen.getByRole('tab', { name: 'Sardor' }));
    fireEvent.click(await screen.findByRole('button', { name: t.childHome.actions.schedule }));
    expect(await screen.findByText(t.familyLessons.scheduleTitle)).toBeTruthy();
    expect(screen.getByText('Tursunov Sardor')).toBeTruthy();
    await waitFor(() =>
      expect(asked.some((x) => x.startsWith('/students/c2/lessons?'))).toBe(true),
    );
  });

  it('sozlamalar: xabarlarni yoqib-oʻchirish yoʻq, markaz bilan bogʻlanish bor', async () => {
    serve([child('c1', 'Tursunova Malika')]);
    render(<App webApp={appWebApp()} clock={CLOCK} />);
    fireEvent.click(await screen.findByRole('button', { name: t.settings.title }));
    expect(
      await screen.findByRole('button', { name: new RegExp(t.centerContact.title) }),
    ).toBeTruthy();
    expect(screen.queryByRole('switch')).toBeNull();
  });
});

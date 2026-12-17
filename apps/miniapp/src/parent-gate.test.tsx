import { miniappMessages as t } from '@lg/i18n';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from './app.js';
import { appWebApp, narrow } from './test-webapp.js';
import { CLOCK, json } from './teacher-flow-helpers.test-util.js';

afterEach(() => {
  cleanup();
  document.getElementById('splash')?.remove();
  localStorage.clear();
  vi.unstubAllGlobals();
});

const student = {
  id: 's1',
  fullName: 'Ali Valiyev',
  phone: null,
  roles: ['student'],
  activeRole: 'student',
};

function stubApi(onBot: () => boolean) {
  const calls: string[] = [];
  vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
    const path = String(url).replace('/api', '');
    calls.push(`${init?.method ?? 'GET'} ${path}`);
    if (path === '/auth/telegram')
      return json(200, { next: 'done', accessToken: 't', user: student });
    if (path === '/auth/me') return json(200, { ...student, permissions: ['student.view'] });
    if (path === '/students?limit=1')
      return json(200, {
        items: [{ id: 'st1', code: 1, fullName: 'Ali Valiyev', guardianTelegram: onBot() }],
      });
    if (path === '/students/st1/guardian-invite')
      return json(200, { url: 'https://t.me/bot?start=inv_x', expiresAt: '2026-12-22' });
    return json(200, []);
  });
  return calls;
}

describe('38-band: ota-onasi botda yoʻq oʻquvchi — majburiy ulash ekrani', () => {
  it('ilova oʻrniga taklif ekrani; ulangach «Tekshirish» — ilova ochiladi', async () => {
    narrow();
    let onBot = false;
    const calls = stubApi(() => onBot);
    const wa = appWebApp();
    wa.storage.set('lg_intro_student', '1');
    render(<App webApp={wa} clock={CLOCK} />);
    await screen.findByRole('heading', { name: t.parentGate.title });
    expect(screen.queryByRole('button', { name: t.gtabs.results })).toBeNull();
    fireEvent.click(screen.getByText(t.guardianInvite.title));
    await waitFor(() => expect(calls).toContain('POST /students/st1/guardian-invite'));
    fireEvent.click(screen.getByRole('button', { name: t.parentGate.check }));
    expect(await screen.findByText(t.parentGate.notYet)).toBeTruthy();
    onBot = true;
    fireEvent.click(screen.getByRole('button', { name: t.parentGate.check }));
    await waitFor(() =>
      expect(screen.queryByRole('heading', { name: t.parentGate.title })).toBeNull(),
    );
  });

  it('ochilish logotipini yopadi — aks holda ekranni toʻsib «Internet sekin» chiqaradi', async () => {
    narrow();
    stubApi(() => false);
    const splash = document.createElement('div');
    splash.id = 'splash';
    splash.setAttribute('role', 'status');
    document.body.append(splash);
    const wa = appWebApp();
    wa.storage.set('lg_intro_student', '1');
    render(<App webApp={wa} clock={CLOCK} />);
    await screen.findByRole('heading', { name: t.parentGate.title });
    await waitFor(() => expect(splash.classList.contains('out')).toBe(true));
  });
});

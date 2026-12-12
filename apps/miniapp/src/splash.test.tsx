import { miniappMessages as t } from '@lg/i18n';
import { PALETTE } from '@lg/ui-core';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import html from '../index.html?raw';
import boot from '../public/boot.js?raw';
import { App } from './app.js';
import { hideSplash } from './splash.js';
import { LOGO_VIEWBOX, LOGO_MONOGRAM_PATH, LOGO_TAGLINE_PATH } from './brand-logo.js';
import { appWebApp } from './test-webapp.js';

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
const user = { id: 'u1', fullName: 'Ali Valiyev', phone: '+998901112233' };
const teacher = { ...user, roles: ['teacher'], activeRole: 'teacher' };

/** Kirish darhol; bosh sahifa ma'lumoti — `release()` chaqirilgach. */
function fakeApi(linked = true) {
  let release: () => void = () => undefined;
  const gate = new Promise<void>((r) => (release = r));
  const asked: string[] = [];
  vi.stubGlobal('fetch', async (url: string) => {
    const path = String(url).replace('/api', '');
    if (path === '/auth/telegram')
      return linked
        ? json(200, { next: 'done', accessToken: 't', user: teacher })
        : json(401, { code: 'TELEGRAM_NOT_LINKED', message: '' });
    if (path === '/auth/me') return json(200, { ...teacher, permissions: [] });
    asked.push(path);
    await gate;
    return json(404, { code: 'NOT_FOUND' });
  });
  return { release: () => release(), asked };
}
const splash = () => document.getElementById('splash');

beforeEach(() => {
  const el = document.createElement('div');
  el.id = 'splash';
  document.body.append(el);
});
afterEach(() => {
  cleanup();
  splash()?.remove();
  vi.unstubAllGlobals();
});

describe('C-01: ochilish ekrani (T-242)', () => {
  it('logotip birinchi maʼlumot kelguncha turadi, keyin ketadi', async () => {
    const api = fakeApi();
    render(<App webApp={appWebApp()} />);
    await waitFor(() => expect(api.asked.length).toBeGreaterThan(0));
    await new Promise((r) => setTimeout(r, 400));
    expect(splash()?.className).toBe('');
    api.release();
    await waitFor(() => expect(splash()).toBeNull());
  });

  it('soʻnayotgan logotip darhol «holat» emas (ekran oʻquvchisi va e2e uni koʻrmaydi)', () => {
    splash()?.setAttribute('role', 'status');
    hideSplash();
    expect(splash()?.getAttribute('role')).toBeNull();
    expect(splash()?.getAttribute('aria-hidden')).toBe('true');
  });

  it('bogʻlanmagan foydalanuvchi — logotip xush kelibsiz ekraniga joy beradi', async () => {
    fakeApi(false);
    render(<App webApp={appWebApp()} />);
    await waitFor(() => expect(splash()).toBeNull());
    expect(screen.queryByLabelText(t.states.loading)).toBeNull();
  });

  it('index.html matn va ranglari lugʻat va palitra bilan bir xil', () => {
    for (const text of [t.splashSlow, t.states.loading]) expect(html).toContain(text);
    expect(html).toContain(`background: ${PALETTE.light.surface}`);
    expect(html).toContain(`color: ${PALETTE.light.text}`);
    expect(boot).toContain(`'${PALETTE.light.surface}'`);
  });

  it('T-244: ochilishdagi logotip — markaz logotipi (yon panel bilan bir manba)', () => {
    expect(html).toContain(`viewBox="${LOGO_VIEWBOX}" fill-rule="evenodd"`);
    expect(html).toContain(`d="${LOGO_MONOGRAM_PATH}"`);
    expect(html).toContain(`d="${LOGO_TAGLINE_PATH}"`);
  });
});

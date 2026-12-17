import { ROLES } from '@lg/contracts';
import { miniappMessages as t } from '@lg/i18n';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { bootAuth } from './api.js';
import { App } from './app.js';
import { cloudRoleStore } from './session/role-store.js';
import { appWebApp, narrow } from './test-webapp.js';
import { CLOCK, json } from './teacher-flow-helpers.test-util.js';

afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.unstubAllGlobals();
  delete (globalThis as { __lgBootAuth?: unknown }).__lgBootAuth;
});

const student = {
  id: 's1',
  fullName: 'Ali Valiyev',
  phone: null,
  roles: ['student'],
  activeRole: 'student',
};

const ok = (body: unknown) => Promise.resolve(json(200, body));

/** O'quvchi API'si; `/auth/me` — qo'lda ochiladigan kechikish bilan. */
function stubStudentApi() {
  const calls: string[] = [];
  let releaseMe: () => void = () => undefined;
  const meGate = new Promise<void>((r) => (releaseMe = r));
  vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
    const path = String(url).replace('/api', '');
    calls.push(
      `${init?.method ?? 'GET'} ${path.split('?')[0]}${path.includes('limit=1') ? '?limit=1' : ''}`,
    );
    if (path === '/auth/telegram')
      return json(200, { next: 'done', accessToken: 't', user: student });
    if (path === '/auth/me') {
      await meGate;
      return json(200, { ...student, permissions: ['student.view'] });
    }
    if (path === '/students?limit=1')
      return json(200, {
        items: [{ id: 'st1', code: 1, fullName: 'Ali Valiyev', guardianTelegram: true }],
      });
    return json(200, []);
  });
  return { calls, releaseMe };
}

describe('ochilish tezligi: kirish va oʻquvchi maʼlumoti oldindan', () => {
  it('boot.js rollari @lg/contracts ROLES bilan bir xil', () => {
    const src = readFileSync(join(dirname(__filename), '../public/boot.js'), 'utf8');
    const list = /var ROLES = \[([^\]]+)\]/.exec(src)?.[1] ?? '';
    expect(list.split(',').map((s) => s.trim().replace(/'/g, ''))).toEqual([...ROLES]);
  });

  it('bootAuth — faqat aynan shu tana bilan va bir marta', async () => {
    const res = ok({});
    (globalThis as { __lgBootAuth?: unknown }).__lgBootAuth = { body: '{"initData":"x"}', res };
    expect(bootAuth('/api/auth/me', { method: 'POST', body: '{"initData":"x"}' })).toBeNull();
    expect(bootAuth('/api/auth/telegram', { method: 'POST', body: '{"initData":"y"}' })).toBeNull();
    expect(bootAuth('/api/auth/telegram', { method: 'POST', body: '{"initData":"x"}' })).toBe(res);
    expect(bootAuth('/api/auth/telegram', { method: 'POST', body: '{"initData":"x"}' })).toBeNull();
  });

  it('boot.js javobi ishlatiladi — ilova kirish soʻrovini qayta yubormaydi', async () => {
    narrow();
    const { calls, releaseMe } = stubStudentApi();
    releaseMe();
    const wa = appWebApp();
    wa.storage.set('lg_intro_student', '1');
    localStorage.setItem('lg_role', 'student');
    const body = JSON.stringify({ initData: wa.initData, role: 'student' });
    (globalThis as { __lgBootAuth?: unknown }).__lgBootAuth = {
      body,
      res: ok({ next: 'done', accessToken: 't', user: student }),
    };
    render(<App webApp={wa} clock={CLOCK} />);
    await screen.findByRole('button', { name: t.gtabs.results });
    expect(calls).not.toContain('POST /auth/telegram');
  });

  it('oʻquvchi maʼlumoti /auth/me ni kutmaydi (parallel)', async () => {
    narrow();
    const { calls, releaseMe } = stubStudentApi();
    const wa = appWebApp();
    wa.storage.set('lg_intro_student', '1');
    render(<App webApp={wa} clock={CLOCK} />);
    // /auth/me hali javob bermagan — bugungi darslar soʻrovi allaqachon ketgan.
    await waitFor(() => expect(calls).toContain('GET /students/st1/lessons'));
    expect(calls).toContain('GET /attendance/history');
    releaseMe();
    await screen.findByRole('button', { name: t.gtabs.results });
    // Ekran keshdagi maʼlumotni oladi — takroriy soʻrov yoʻq.
    expect(calls.filter((c) => c === 'GET /students?limit=1')).toHaveLength(1);
    expect(calls.filter((c) => c === 'GET /students/st1/lessons')).toHaveLength(1);
  });
});

describe('rol: localStorage — CloudStorage kutilmaydi', () => {
  it('localStorage’dagi rol darhol; yoʻq boʻlsa CloudStorage va keyingisi uchun saqlanadi', async () => {
    const wa = appWebApp();
    const getItem = vi.spyOn(wa.CloudStorage!, 'getItem');
    const store = cloudRoleStore(wa);
    wa.storage.set('lg_role', 'teacher');
    expect(await store.get()).toBe('teacher');
    expect(localStorage.getItem('lg_role')).toBe('teacher');
    getItem.mockClear();
    expect(await store.get()).toBe('teacher');
    expect(getItem).not.toHaveBeenCalled();
    await store.set('student');
    expect(localStorage.getItem('lg_role')).toBe('student');
    await store.clear();
    expect(localStorage.getItem('lg_role')).toBeNull();
  });
});

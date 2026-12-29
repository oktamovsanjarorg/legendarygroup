import type { OralCheckDetail, OralChecksResponse } from '@lg/contracts';
import { appWebApp } from './test-webapp.js';
import { miniappMessages as t } from '@lg/i18n';
import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from './app.js';
import { CLOCK, json, setupApi } from './teacher-flow-helpers.test-util.js';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const ROSTER = [
  { studentId: 's1', fullName: 'Hasan Valiyev', code: 101, passed: null, note: null },
  { studentId: 's2', fullName: 'Zarina Aliyeva', code: 102, passed: null, note: null },
  { studentId: 's3', fullName: 'Oybek Sodiqov', code: 103, passed: null, note: null },
];

/** Ustoz oqimi uchun soxta server: savol-javob endpointlari + umumiy `setupApi`. */
function setupOralApi() {
  const calls = setupApi({});
  const base = globalThis.fetch;
  const list: OralChecksResponse = { items: [] };
  vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
    const path = String(url).replace('/api', '');
    const method = init?.method ?? 'GET';
    if (!path.startsWith('/oral-checks')) return base(url, init);
    const body = init?.body ? JSON.parse(String(init.body)) : null;
    calls.push({ method, path, body });
    if (path.startsWith('/oral-checks/roster'))
      return json(200, { editable: true, roster: ROSTER });
    if (path === '/oral-checks?groupId=g1') return json(200, list);
    if (path === '/oral-checks' && method === 'POST') {
      const marks = body.marks as { passed: boolean }[];
      const created: OralCheckDetail = {
        id: '01900000-0000-7000-8000-0000000000f1',
        groupId: 'g1',
        groupName: 'IELTS B2',
        topic: body.topic,
        date: body.date,
        passed: marks.filter((m) => m.passed).length,
        failed: marks.filter((m) => !m.passed).length,
        students: ROSTER.length,
        editable: true,
        roster: ROSTER,
      };
      list.items.push(created);
      return json(201, created);
    }
    return json(404, { code: 'NOT_FOUND' });
  });
  return calls;
}

describe('Ustoz MT-15/16 savol-javob (T-319, BR-48)', () => {
  it('mavzu → ✅/❌ bir bosishda (qatnashmagan belgisiz) → POST /oral-checks 1 marta', async () => {
    const calls = setupOralApi();
    const wa = appWebApp();
    render(<App webApp={wa} clock={CLOCK} />);

    await userEvent.click(await screen.findByRole('button', { name: t.tabs.students }));
    await userEvent.click(await screen.findByText('IELTS B2'));
    await userEvent.click(await screen.findByText(t.oral.groupAction));
    expect(await screen.findByText(t.oral.empty)).toBeTruthy();
    act(() => wa.MainButton.click());

    await userEvent.type(await screen.findByLabelText(t.oral.topic), 'Present Perfect');
    const row = (name: string) => within(screen.getByText(name).closest('li') as HTMLElement);
    await userEvent.click(row('Hasan Valiyev').getByRole('button', { name: t.oral.passed }));
    await userEvent.click(row('Zarina Aliyeva').getByRole('button', { name: t.oral.failed }));
    // Qayta bosish — belgi olib tashlanadi, keyin yana qo'yiladi.
    await userEvent.click(row('Zarina Aliyeva').getByRole('button', { name: t.oral.failed }));
    await userEvent.click(row('Zarina Aliyeva').getByRole('button', { name: t.oral.failed }));
    await userEvent.click(row('Zarina Aliyeva').getByRole('button', { name: /Izoh/ }));
    await userEvent.type(row('Zarina Aliyeva').getByRole('textbox'), 'Takrorlasin');

    await waitFor(() => expect(wa.MainButton.params.text).toBe('Saqlash · 1/2 oʻtdi'));
    act(() => wa.MainButton.click());

    await waitFor(() =>
      expect(calls.filter((c) => c.method === 'POST' && c.path === '/oral-checks')).toHaveLength(1),
    );
    expect(calls.find((c) => c.method === 'POST' && c.path === '/oral-checks')?.body).toEqual({
      groupId: 'g1',
      topic: 'Present Perfect',
      date: '2026-11-16',
      marks: [
        { studentId: 's1', passed: true },
        { studentId: 's2', passed: false, note: 'Takrorlasin' },
      ],
    });
    // Ro'yxatga qaytadi: mavzu va «1/2 o'tdi».
    expect(await screen.findByText('Present Perfect')).toBeTruthy();
    expect(screen.getByText('1/2 oʻtdi')).toBeTruthy();
  });
});

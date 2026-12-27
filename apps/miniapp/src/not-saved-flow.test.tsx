import { errorMessages, miniappMessages as t } from '@lg/i18n';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from './app.js';
import { attendanceQueue } from './data/attendance-queue.js';
import { reloadNotSaved } from './data/not-saved.js';
import { CLOCK, json, setupApi } from './teacher-flow-helpers.test-util.js';
import { appWebApp } from './test-webapp.js';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  localStorage.clear();
  reloadNotSaved();
});

describe('oflayn davomat rad etilsa — ekranda koʻrinadi (FR-ATT-6)', () => {
  it('guruh, vaqt, kim va sabab chiqadi; «Tushunarli» — yopiladi', async () => {
    setupApi({});
    const base = globalThis.fetch;
    vi.stubGlobal('fetch', async (url: string, init?: RequestInit) =>
      String(url).endsWith('/attendance/lessons/L1') && init?.method === 'POST'
        ? json(409, { code: 'LESSON_CANCELLED', message: errorMessages.LESSON_CANCELLED })
        : base(url, init),
    );
    attendanceQueue.enqueue({
      lessonId: 'L1',
      body: { clientMutationId: 'm1', items: [] },
      label: {
        groupName: '9-A matematika',
        startsAt: '2026-11-15T09:00:00+05:00',
        who: 'Kelmadi: Hasan Valiyev',
      },
    });
    render(<App webApp={appWebApp()} clock={CLOCK} />);
    expect(await screen.findByText(t.notSaved.title.attendance)).toBeTruthy();
    expect(screen.getByText(/9-A matematika · .*09:00/)).toBeTruthy();
    expect(screen.getByText('Kelmadi: Hasan Valiyev')).toBeTruthy();
    expect(screen.getByText(new RegExp(errorMessages.LESSON_CANCELLED))).toBeTruthy();
    expect(attendanceQueue.queued()).toEqual([]);
    await userEvent.click(screen.getByRole('button', { name: t.notSaved.dismiss }));
    await waitFor(() => expect(screen.queryByText(t.notSaved.title.attendance)).toBeNull());
  });
});

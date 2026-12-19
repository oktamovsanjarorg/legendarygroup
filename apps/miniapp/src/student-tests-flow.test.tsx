import type { AttemptView, MyOnlineTestItem } from '@lg/contracts';
import { miniappMessages as t } from '@lg/i18n';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from './app.js';
import { appWebApp, narrow } from './test-webapp.js';
import { CLOCK, json } from './teacher-flow-helpers.test-util.js';

const m = t.onlineTest;

afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.unstubAllGlobals();
});

const NOW = '2026-11-16T05:00:00.000Z';
const item: MyOnlineTestItem = {
  testId: 't1',
  title: 'Mock test 1',
  date: '2026-11-16',
  state: 'open',
  opensAt: '2026-11-16T04:00:00.000Z',
  closesAt: '2026-11-16T12:00:00.000Z',
  timeLimitMin: 30,
  questionCount: 3,
  attempt: null,
};
const attempt: AttemptView = {
  id: 'a1',
  testId: 't1',
  title: 'Mock test 1',
  questionCount: 3,
  variants: 4,
  writtenFrom: null,
  scale: 'percent',
  sections: [{ id: 'A', from: 1, to: 3, pointsMilli: '1000' }],
  fileId: 'f1',
  questions: [],
  status: 'started',
  startedAt: NOW,
  deadlineAt: '2026-11-16T05:30:00.000Z',
  submittedAt: null,
  serverNow: NOW,
  answers: {},
  clientSeq: 0,
  score: null,
  review: null,
  reveal: 'after_close',
};
const score = {
  rawMilli: '2000',
  maxMilli: '3000',
  percent: 67,
  scaled: 67,
  grade: null,
  correct: 2,
  wrong: 0,
  blank: 1,
};

type Handler = (body: { clientSeq?: number } | null) => Response;

function stubApi() {
  const calls: { method: string; path: string; body: unknown }[] = [];
  let started = false;
  const routes: Record<string, Handler> = {
    'POST /auth/telegram': () =>
      json(200, {
        next: 'done',
        accessToken: 't',
        user: { id: 's1', fullName: 'Oʻquvchi', roles: ['student'], activeRole: 'student' },
      }),
    'GET /auth/me': () =>
      json(200, {
        id: 's1',
        fullName: 'Oʻquvchi',
        phone: null,
        roles: ['student'],
        activeRole: 'student',
        permissions: ['results.view'],
      }),
    'GET /tests/online/mine': () => json(200, [item]),
    'GET /students?limit=1': () => json(200, { items: [{ id: 'st1', fullName: 'Oʻquvchi' }] }),
    'GET /tests/student/st1': () => json(200, []),
    'GET /grades/students/st1/progress': () =>
      json(200, { rank: null, totalStudents: null, gradesTrend: [], testResults: [] }),
    'GET /tests/t1/attempt': () =>
      started ? json(200, attempt) : json(404, { code: 'NOT_FOUND' }),
    'POST /tests/t1/attempt': () => {
      started = true;
      return json(201, attempt);
    },
    'GET /tests/t1/attempt/file': () => json(200, { url: 'https://s3.test/f1.pdf' }),
    'PUT /tests/t1/attempt/answers': (b) =>
      json(200, {
        saved: true,
        clientSeq: b?.clientSeq,
        deadlineAt: attempt.deadlineAt,
        serverNow: NOW,
      }),
    'POST /tests/t1/attempt/submit': () =>
      json(201, {
        ...attempt,
        status: 'submitted',
        deadlineAt: null,
        answers: { '1': 'a', '2': 'b' },
        score,
        review: [
          { q: 1, answer: 'a', correct: 'a', state: 'correct' },
          { q: 3, answer: null, correct: 'c', state: 'blank' },
        ],
      }),
  };
  vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
    const path = String(url).replace(/^.*\/api/u, '');
    const method = init?.method ?? 'GET';
    const body = init?.body ? JSON.parse(String(init.body)) : null;
    calls.push({ method, path, body });
    return routes[`${method} ${path}`]?.(body) ?? json(404, { code: 'NOT_FOUND' });
  });
  return calls;
}

describe('T-275 oʻquvchi onlayn testi: roʻyxat → boshlash → avtosaqlash → topshirish → natija', () => {
  it('toʻliq oqim', async () => {
    narrow();
    const calls = stubApi();
    const wa = appWebApp();
    wa.storage.set('lg_intro_student', '1');
    render(<App webApp={wa} clock={CLOCK} />);
    // 40/41-band: testlar — pastki menyudagi «Testlar» tabida.
    fireEvent.click(await screen.findByRole('button', { name: t.tabs.tests }));

    fireEvent.click(await screen.findByText('Mock test 1'));
    await waitFor(() => expect(wa.MainButton.params.text).toBe(m.start));
    expect(screen.getByText(m.startConfirm)).toBeTruthy();
    act(() => wa.MainButton.click());

    fireEvent.click(await screen.findByRole('button', { name: '1. A' }));
    fireEvent.click(screen.getByRole('button', { name: '2. B' }));
    expect(screen.getByText('30:00')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: m.openFile }));
    await waitFor(() => expect(wa.links).toEqual(['https://s3.test/f1.pdf']));
    await waitFor(
      () => expect(calls.some((c) => c.path === '/tests/t1/attempt/answers')).toBe(true),
      { timeout: 3000 },
    );
    const save = calls.find((c) => c.path === '/tests/t1/attempt/answers');
    expect(save?.body).toEqual({ clientSeq: 1, answers: { '1': 'a', '2': 'b' } });
    expect(await screen.findByText(m.saved)).toBeTruthy();

    await waitFor(() => expect(wa.MainButton.params.text).toBe(m.submit));
    act(() => wa.MainButton.click());
    expect(screen.getByText(m.submitBlank.replace('{n}', '1'))).toBeTruthy();
    act(() => wa.MainButton.click());
    expect(await screen.findByText('67%')).toBeTruthy();
    expect(screen.getByText(m.reviewTitle)).toBeTruthy();
    expect(screen.getByLabelText('3. Javobsiz')).toBeTruthy();
    const submit = calls.find((c) => c.path === '/tests/t1/attempt/submit');
    expect(submit?.body).toEqual({ clientSeq: 2, answers: {} });
  });
});

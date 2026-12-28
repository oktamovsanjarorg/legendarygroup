import type { AttemptView, MyOnlineTestItem } from '@lg/contracts';
import { vi } from 'vitest';
import { json } from './teacher-flow-helpers.test-util.js';

export const NOW = '2026-11-16T05:00:00.000Z';
export const item: MyOnlineTestItem = {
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
export const attempt: AttemptView = {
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
export const score = {
  rawMilli: '2000',
  maxMilli: '3000',
  percent: 67,
  scaled: 67,
  grade: null,
  correct: 2,
  wrong: 0,
  blank: 1,
};

const submitted = {
  ...attempt,
  status: 'submitted',
  deadlineAt: null,
  answers: { '1': 'a', '2': 'b' },
  score,
  review: [
    { q: 1, answer: 'a', correct: 'a', state: 'correct' },
    { q: 3, answer: null, correct: 'c', state: 'blank' },
  ],
};

export type Handler = (body: { clientSeq?: number } | null) => Response;

/** `overrides` — alohida holatlar uchun javoblarni almashtiradi. */
export function stubApi(overrides: Record<string, Handler> = {}) {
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
    'POST /tests/t1/attempt/submit': () => json(201, submitted),
  };
  vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
    const path = String(url).replace(/^.*\/api/u, '');
    const method = init?.method ?? 'GET';
    const body = init?.body ? JSON.parse(String(init.body)) : null;
    calls.push({ method, path, body });
    const key = `${method} ${path}`;
    return (overrides[key] ?? routes[key])?.(body) ?? json(404, { code: 'NOT_FOUND' });
  });
  return calls;
}

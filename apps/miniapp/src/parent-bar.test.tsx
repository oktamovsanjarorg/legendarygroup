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

const g = t.parentGate;
const student = {
  id: 's1',
  fullName: 'Ali Valiyev',
  phone: null,
  roles: ['student'],
  activeRole: 'student',
};
const score = {
  rawMilli: '4000',
  maxMilli: '5000',
  percent: 80,
  scaled: null,
  grade: null,
  correct: 4,
  wrong: 1,
  blank: 0,
};

/** Server kabi: ota-ona ulanmaguncha ball `null`, natijalar 403 `PARENT_REQUIRED`. */
function stubApi(onBot: () => boolean) {
  const calls: string[] = [];
  const closed = () => json(403, { code: 'PARENT_REQUIRED' });
  const scored = () => (onBot() ? score : null);
  const routes: Record<string, () => Response> = {
    'POST /auth/telegram': () => json(200, { next: 'done', accessToken: 't', user: student }),
    'GET /auth/me': () => json(200, { ...student, permissions: ['student.view', 'results.view'] }),
    'GET /students?limit=1': () =>
      json(200, {
        items: [
          { id: 'st1', code: 1, fullName: 'Ali Valiyev', groups: [], guardianTelegram: onBot() },
        ],
      }),
    'POST /students/st1/guardian-invite': () =>
      json(200, { url: 'https://t.me/bot?start=inv_x', expiresAt: '2026-12-22' }),
    'GET /tests/online/mine': () =>
      json(200, [
        {
          testId: 't1',
          title: 'Mock 1',
          date: '2026-12-13',
          state: 'closed',
          opensAt: '2026-12-13T05:00:00Z',
          closesAt: null,
          timeLimitMin: null,
          questionCount: 5,
          attempt: { status: 'submitted', deadlineAt: null, score: scored() },
        },
      ]),
    'GET /tests/t1/attempt': () =>
      json(200, {
        id: 'a1',
        testId: 't1',
        title: 'Mock 1',
        status: 'submitted',
        score: scored(),
        review: null,
        reveal: 'never',
      }),
    'GET /tests/student/st1': () => (onBot() ? json(200, []) : closed()),
    'GET /grades/students/st1/progress': () =>
      onBot()
        ? json(200, { rank: null, totalStudents: null, gradesTrend: [], testResults: [] })
        : closed(),
  };
  vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
    const key = `${init?.method ?? 'GET'} ${String(url).replace('/api', '')}`;
    calls.push(key);
    return routes[key]?.() ?? json(200, []);
  });
  return calls;
}

function open(onBot: () => boolean, startParam?: string) {
  narrow();
  const calls = stubApi(onBot);
  const wa = appWebApp({ startParam });
  wa.storage.set('lg_intro_student', '1');
  render(<App webApp={wa} clock={CLOCK} />);
  return calls;
}
const bar = () => screen.findByRole('region', { name: g.title });
const tab = (name: string) => fireEvent.click(screen.getByRole('button', { name }));

describe('BR-52: ota-onasi botda yoʻq oʻquvchi — ilova ochiq, natijalar yopiq', () => {
  it('«Bugun» ochiladi: tepada yozuv, oxirgi natija yoʻq; «Ulash» — profildagi ulash joyiga', async () => {
    const calls = open(() => false);
    await bar();
    expect(await screen.findByText(t.studentPanel.noLessonsToday)).toBeTruthy();
    await waitFor(() => expect(calls).toContain('GET /tests/online/mine'));
    expect(screen.queryByText(t.studentPanel.lastResult)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: g.barAction }));
    expect(await screen.findByText(t.studentPanel.linkGuardian)).toBeTruthy();
    // Yopib boʻlmaydi: boshqa sahifada ham turadi
    await bar();
  });

  it('Natijalar oʻrnida ulash; soʻrov ketmaydi; ota-ona ulanib «Tekshirish» — natijalar ochiladi', async () => {
    let onBot = false;
    const calls = open(() => onBot);
    await bar();
    tab(t.gtabs.results);
    await screen.findByRole('heading', { name: g.lockedTitle });
    expect(calls).not.toContain('GET /tests/student/st1');
    fireEvent.click(screen.getByRole('button', { name: g.action }));
    await waitFor(() => expect(calls).toContain('POST /students/st1/guardian-invite'));
    fireEvent.click(screen.getByRole('button', { name: g.check }));
    expect(await screen.findByText(g.notYet)).toBeTruthy();
    onBot = true;
    fireEvent.click(screen.getByRole('button', { name: g.check }));
    await waitFor(() => expect(calls).toContain('GET /tests/student/st1'));
    await waitFor(() => expect(screen.queryByRole('heading', { name: g.lockedTitle })).toBeNull());
    expect(screen.queryByRole('region', { name: g.title })).toBeNull();
  });

  it('test natijasi oʻrnida ham shu yozuv; ulangach oʻsha sahifada ball chiqadi', async () => {
    let onBot = false;
    open(() => onBot, 'otst_t1');
    await screen.findByRole('heading', { name: g.lockedTitle });
    onBot = true;
    fireEvent.click(screen.getByRole('button', { name: g.check }));
    expect(await screen.findByText('80%')).toBeTruthy();
  });

  it('ota-ona endi uzilgan (kesh eski): server 403 bersa ham ulash yozuvi chiqadi', async () => {
    let first = true;
    // Kartochka «ulangan» deb keldi, natija soʻrovi esa yopiq
    open(() => {
      const v = first;
      first = false;
      return v;
    });
    await screen.findByText(t.studentPanel.noLessonsToday);
    tab(t.gtabs.results);
    await screen.findByRole('heading', { name: g.lockedTitle });
  });

  it('ota-onasi ulangan — yozuv yoʻq', async () => {
    open(() => true);
    await screen.findByText(t.studentPanel.noLessonsToday);
    expect(screen.queryByRole('region', { name: g.title })).toBeNull();
  });
});

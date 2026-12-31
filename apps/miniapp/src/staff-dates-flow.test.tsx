import { errorMessages, miniappMessages as t } from '@lg/i18n';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from './app.js';
import { CLOCK, json } from './teacher-flow-helpers.test-util.js';
import { appWebApp, narrow } from './test-webapp.js';

/** T-537 (BR-3): sana tuzatish — kalendardan tanlash, koʻrish, saqlash. Bugun — 2026-11-16. */
const c = t.staffDates;
const ENROLLMENT = {
  id: 'e1',
  studentId: 's1',
  group: { id: 'g1', name: 'Matematika 9' },
  startDate: '2026-11-15',
  endDate: null,
  endReason: null,
  discountPercent: null,
  state: 'active',
  freezes: [],
};
const STUDENT = {
  id: 's1',
  code: 7,
  fullName: 'Karimov Bobur',
  phone: null,
  archivedAt: null,
  guardians: [],
  groups: [{ id: 'g1', name: 'Matematika 9' }],
};
const RESULT = {
  months: [{ period: '2026-11', before: '103000', after: '450000' }],
  debt: { before: '103000', after: '450000' },
  advance: { before: '0', after: '0' },
  repriced: false,
};

function open(reply: (path: string) => Response | null = () => null) {
  const posts: { path: string; body: unknown }[] = [];
  const user = { id: 'u1', fullName: 'Ali Valiyev', roles: ['admin'], activeRole: 'admin' };
  const permissions = ['student.view', 'student.manage'];
  vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
    const path = String(url).replace('/api', '');
    if (path === '/auth/telegram') return json(200, { next: 'done', accessToken: 't', user });
    if (path === '/auth/me') return json(200, { ...user, phone: '+998901112233', permissions });
    if (init?.body) {
      posts.push({ path, body: JSON.parse(String(init.body)) });
      return reply(path) ?? json(200, RESULT);
    }
    if (path === '/students/s1') return json(200, STUDENT);
    if (path === '/students/s1/enrollments') return json(200, [ENROLLMENT]);
    if (path === '/billing/ledger/s1/summary')
      return json(200, { balance: '103000', billingPending: false, paidMonths: null });
    return json(404, { code: 'NOT_FOUND' });
  });
  narrow();
  const wa = appWebApp({ startParam: 'stu_s1' });
  render(<App webApp={wa} clock={CLOCK} />);
  return { wa, posts };
}
const press = async (name: string | RegExp) =>
  fireEvent.click(await screen.findByRole('button', { name }));
/** Kartochka → guruh oynasi → «Kelgan sanasi». */
const toDates = async () => {
  await press(/Matematika 9/);
  await press(/Kelgan sanasi/);
};
/** Kalendarda kun bosiladi; boshqa oy boʻlsa — avval oldingi oyga. */
const setStart = async (day: string, back = 0) => {
  for (let i = 0; i < back; i += 1) await press(t.staffKit.prevMonth);
  await press(day);
};
/** Yangi summa hisob qatorida (qarz ham shu songa teng — ikkita). */
const shown = () => screen.findAllByText(/^450.000$/);

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('T-537 sanani tuzatish', () => {
  it('yangi hisob koʻrinadi → koʻrilgan summa bilan saqlanadi', async () => {
    const { wa, posts } = open();
    await toDates();
    expect(await screen.findByText(c.pick)).toBeTruthy();
    expect(posts).toEqual([]);
    await setStart('1-noyabr');
    await shown();
    expect(posts.map((p) => p.path)).toEqual(['/billing/enrollments/e1/dates/preview']);
    // Tugmada yangi summa — hisob sahifaning oʻzida koʻringan, qoʻshimcha oyna yoʻq.
    expect(wa.MainButton.params.text?.replace(/\u00a0/g, ' ')).toBe('Saqlash · noyabr 450 000');
    act(() => wa.MainButton.click());
    await waitFor(() =>
      expect(posts).toContainEqual({
        path: '/billing/enrollments/e1/dates',
        body: {
          startDate: '2026-11-01',
          endDate: null,
          expected: [{ period: '2026-11', after: '450000' }],
        },
      }),
    );
    await screen.findByText(t.staffEnroll.transfer); // aʼzolik sahifasiga qaytdi
  });

  it('saqlash paytida hisob oʻzgargan: xabar va yangi summa, sahifada qoladi', async () => {
    const { wa, posts } = open((path) =>
      path.endsWith('/dates') ? json(409, { code: 'DATES_CHANGED' }) : null,
    );
    await toDates();
    await setStart('1-noyabr');
    await shown();
    act(() => wa.MainButton.click());
    expect((await screen.findByRole('alert')).textContent).toBe(errorMessages.DATES_CHANGED);
    await waitFor(() => expect(posts.at(-1)?.path).toMatch(/preview$/));
    await shown();
  });

  it('BR-39 yopilgan oy: qaysi oy ekani yoziladi, saqlab boʻlmaydi', async () => {
    const { posts } = open(() =>
      json(409, { code: 'DATE_IN_CLOSED_MONTH', details: { period: '2026-10' } }),
    );
    await toDates();
    await setStart('5-oktabr', 1);
    expect((await screen.findByRole('alert')).textContent).toMatch(/oktabr.*yopilgan/i);
    expect(posts).toHaveLength(1);
  });
});

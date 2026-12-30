import type { TeacherCodeSuggestion } from '@lg/contracts';
import { miniappMessages as t } from '@lg/i18n';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from './app.js';
import { CLOCK, json } from './teacher-flow-helpers.test-util.js';
import { appWebApp, narrow } from './test-webapp.js';

/** T-554 (Q-146): titul kodi formada tayyor turadi, tegilmasa — server oʻzi beradi. */
const c = t.titul;
const GROUP = {
  id: 'g1',
  name: 'Matematika 9',
  status: 'active',
  course: { id: 'c1', name: 'Matematika' },
  mainTeacher: { id: 't1', fullName: 'Rustamov Aziz' },
};
const STUDENT = { id: 's1', code: 7, fullName: 'Karimov Bobur', phone: null, archivedAt: null };
const KPI = {
  revenueToday: '0',
  revenueYesterday: '0',
  attendance: 0,
  unmarked: 0,
  absentToday: 0,
  queue: 0,
  approvals: 0,
  todayLessons: [],
};
const QUOTE = {
  period: '2026-11',
  monthlyPrice: '800000',
  amount: '171000',
  lessonsLeft: 3,
  lessonsTotal: 13,
  askFullMonth: true,
};
const DATA: Record<string, unknown> = {
  '/dashboard/director': KPI,
  '/groups': [GROUP, { ...GROUP, id: 'g2', name: 'Kimyo 11' }],
  '/students': { items: [], nextCursor: null },
  '/students/s1': { ...STUDENT, groups: [], guardians: [] },
  '/students/s1/enrollments': [],
  '/billing/ledger/s1/summary': {
    balance: '0',
    totalDebt: '0',
    totalAdvance: '0',
    billingPending: false,
    paidMonths: null,
  },
  '/students/s1/guardian-invite': { url: 'https://t.me/lg_bot?start=gi_a', expiresAt: '' },
  '/students/s1/teacher-codes': {
    items: [
      {
        teacherId: 't1',
        teacherName: 'Rustamov Aziz',
        groups: [{ id: 'g1', name: 'Matematika 9' }],
        code: 104,
      },
    ],
  },
};

const suggestion = (q: URLSearchParams): TeacherCodeSuggestion => {
  if (q.get('groupId') === 'g2')
    return { teacher: null, current: null, suggested: null, takenBy: null };
  return {
    teacher: { id: 't1', fullName: 'Rustamov Aziz' },
    current: q.get('studentId') === 's1' ? 104 : null,
    suggested: 115,
    takenBy: q.get('code') === '114' ? 'Aliyev Vali' : null,
  };
};

/** Saqlangach yozilgan 230 — endi shu oʻquvchining oʻziniki, server uni band deydi. */
function checked(q: URLSearchParams, saved: boolean, checks: { before: number; after: number }) {
  const answer = suggestion(q);
  if (q.get('code') !== '230') return answer;
  checks[saved ? 'after' : 'before'] += 1;
  return saved ? { ...answer, takenBy: 'Normatov Jahongir' } : answer;
}

function open(permissions: string[] = ['student.manage']) {
  const sent: { path: string; body: unknown }[] = [];
  /** «230 boʻshmi» soʻrovlari: saqlashdan oldingi va keyingi. */
  const checks = { before: 0, after: 0 };
  const user = { id: 'u1', fullName: 'Ali Valiyev', roles: ['director'], activeRole: 'director' };
  vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
    const path = String(url).replace('/api', '');
    if (path === '/auth/telegram') return json(200, { next: 'done', accessToken: 't', user });
    if (path === '/auth/me') return json(200, { ...user, phone: '+998901112233', permissions });
    if (init?.body) {
      sent.push({ path, body: JSON.parse(String(init.body)) });
      return json(200, { id: 's1', fullName: 'Normatov Jahongir', items: [] });
    }
    const [name = '', query] = path.split('?');
    if (name === '/teacher-codes/suggestion')
      return json(200, checked(new URLSearchParams(query), sent.length > 0, checks));
    if (name === '/billing/first-month') return json(200, QUOTE);
    const body = DATA[name];
    return body ? json(200, body) : json(404, { code: 'NOT_FOUND' });
  });
  narrow();
  const wa = appWebApp();
  render(<App webApp={wa} clock={CLOCK} />);
  return { wa, sent, checks };
}
const press = async (name: string | RegExp) =>
  fireEvent.click(await screen.findByRole('button', { name }));
const code = async () => (await screen.findByLabelText(c.label)) as HTMLInputElement;
const type = async (value: string) => fireEvent.change(await code(), { target: { value } });

async function newStudent() {
  const app = open();
  await press(t.staffMore.items.newStudent);
  fireEvent.change(await screen.findByLabelText(t.staffNew.fullName), {
    target: { value: 'Normatov Jahongir' },
  });
  fireEvent.change(screen.getByLabelText(t.staffNew.phone), { target: { value: '901234567' } });
  await press(/Matematika 9/);
  await waitFor(async () => expect((await code()).value).toBe('115'));
  return app;
}
const enrollment = (sent: { body: unknown }[]) =>
  (sent[0]?.body as { enrollment: object }).enrollment;

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('T-554: titul kodi formada', () => {
  it('T-578: pastda «Asosiy» va «Qoʻshish», menyu yoʻq; yozilgani boʻlsa «Asosiy» avval soʻraydi', async () => {
    await newStudent();
    const m = t.bottomNav;
    const button = (name: string) => screen.queryByRole('button', { name });
    expect(button(t.staffNew.save)).toBeTruthy();
    expect(button(t.stabs.more)).toBeNull();
    const name = screen.getByLabelText(t.staffNew.fullName);
    await userEvent.type(name, 's');
    act(() => name.blur());
    await press(m.home);
    expect(await screen.findByRole('dialog', { name: m.leaveTitle })).toBeTruthy();
    await press(m.stay);
    expect(screen.getByDisplayValue('Normatov Jahongirs')).toBeTruthy();
    await press(m.home);
    await press(m.leave);
    await waitFor(() => expect(button(t.stabs.more)).toBeTruthy());
    expect(button(m.home)).toBeNull();
  });

  it('tayyor turadi; tegilmasa soʻrovga qoʻshilmaydi — boʻsh kodni server beradi', async () => {
    const { wa, sent } = await newStudent();
    expect(screen.getByText(c.ready)).toBeTruthy();
    act(() => wa.MainButton.click());
    await waitFor(() => expect(sent).toHaveLength(1));
    expect(enrollment(sent)).not.toHaveProperty('teacherCode');
  });

  it('band kod: kimniki yoziladi, saqlanmaydi; boʻsh kod bir bosishda; oʻz kodi yuboriladi', async () => {
    const { wa, sent } = await newStudent();
    await type('114');
    expect(await screen.findByText('114 band: Aliyev Vali')).toBeTruthy();
    act(() => wa.MainButton.click());
    expect(sent).toHaveLength(0);
    await press('115 — boʻsh, shuni qoʻyish');
    expect((await code()).value).toBe('115');
    await type('0');
    expect(await screen.findByText(c.bad)).toBeTruthy();
    await type('230');
    expect(await screen.findByText(c.typed)).toBeTruthy();
    act(() => wa.MainButton.click());
    await waitFor(() => expect(sent).toHaveLength(1));
    expect(enrollment(sent)).toMatchObject({ groupId: 'g1', teacherCode: 230 });
  });

  it('T-558: oʻz kodi bilan qoʻshilgach forma shu kodni «band» demaydi', async () => {
    const { wa, checks } = await newStudent();
    await type('230');
    await waitFor(() => expect(checks.before).toBe(1));
    act(() => wa.MainButton.click());
    await screen.findByRole('dialog');
    await waitFor(() => expect(checks.after).toBe(1));
    await act(() => new Promise((ok) => setTimeout(ok, 50)));
    expect(screen.queryByText(/230 band/)).toBeNull();
    expect(screen.getByText(c.typed)).toBeTruthy();
  });

  it('T-558: qoʻshildi → QR oynasi (guruhi, titul kodi); «Yana» — guruh qoladi, forma toza', async () => {
    const v = t.invites;
    const { wa, sent } = await newStudent();
    act(() => wa.MainButton.click());
    expect(await screen.findByText(v.added.replace('{name}', 'Normatov Jahongir'))).toBeTruthy();
    expect(await screen.findByText('Matematika 9 · titul kodi 104')).toBeTruthy();
    expect(await screen.findByRole('img', { name: /Normatov Jahongir/ })).toBeTruthy();
    // Oyna ochiq paytda «Qoʻshish» yoʻq — ikki marta qoʻshib boʻlmaydi
    expect(wa.MainButton.params.is_visible).toBe(false);
    await press(new RegExp(v.more));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(wa.MainButton.params.is_visible).toBe(true);
    expect((screen.getByLabelText(t.staffNew.fullName) as HTMLInputElement).value).toBe('');
    expect((await code()).value).toBe('115');
    expect(sent).toHaveLength(1);
  });

  it('guruhda ustoz yoʻq — kod soʻralmaydi; guruhsiz — qator yoʻq', async () => {
    await newStudent();
    await press(/Kimyo 11/);
    expect(await screen.findByText(c.noTeacher)).toBeTruthy();
    expect(screen.queryByLabelText(c.label)).toBeNull();
    await press(/Kimyo 11/);
    await waitFor(() => expect(screen.queryByText(c.noTeacher)).toBeNull());
  });

  it('bazadagi oʻquvchi: kodi bor — oʻsha qoladi; kartada koʻrinadi va oʻzgaradi', async () => {
    const { wa, sent } = await newStudent();
    act(() => wa.MainButton.click());
    await waitFor(() => expect(sent).toHaveLength(1));
    await press(t.invites.openCard);
    await press(/^Titul kodi.*Rustamov Aziz.*104/);
    await waitFor(async () => expect((await code()).value).toBe('104'));
    expect(screen.getByText(c.own)).toBeTruthy();
    await type('114');
    await screen.findByText('114 band: Aliyev Vali');
    const save = screen.getByRole('button', { name: c.save });
    expect(save.hasAttribute('disabled')).toBe(true);
    await type('231');
    await waitFor(() => expect(save.hasAttribute('disabled')).toBe(false));
    fireEvent.click(save);
    await waitFor(() =>
      expect(sent[1]).toEqual({
        path: '/students/s1/teacher-codes',
        body: { teacherId: 't1', code: 231 },
      }),
    );
  });
});

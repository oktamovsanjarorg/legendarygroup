import { miniappMessages as t } from '@lg/i18n';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from './app.js';
import { CLOCK, json, setupApi } from './teacher-flow-helpers.test-util.js';
import { appWebApp, narrow } from './test-webapp.js';

/** Ustozning yangi tablari (T-557). Bugun — 2026-11-16, dushanba, soat 10:00. */
const TODAY = '2026-11-16';
const PERMISSIONS = [
  'group.view',
  'student.view',
  'test.manage',
  'attendance.mark',
  'announcement.send',
  'payroll.view_own',
  'chat.handle_own',
];
const lesson = (id: string, date: string, hours: string) => ({
  id,
  group: { id: 'g1', name: 'IELTS B2' },
  date,
  startTime: hours.slice(0, 5),
  endTime: hours.slice(6),
  room: { id: 'r1', name: '101-xona' },
  teacher: { id: 'u1', name: 'Ali Valiyev' },
  isSubstitute: false,
  status: 'scheduled',
});
const LESSONS = [
  lesson('old', '2026-11-14', '09:00-10:00'),
  lesson('past', TODAY, '08:00-09:00'),
  lesson('now', TODAY, '09:30-11:00'),
];
const student = (id: string, fullName: string, telegram: boolean) => ({
  id,
  fullName,
  groups: [
    { id: 'g1', name: 'IELTS B2' },
    { id: 'boshqa', name: 'Boshqa ustoz guruhi' },
  ],
  telegram,
  guardianTelegram: false,
});
const attendance = (id: string) => ({
  lessonId: id,
  canEdit: true,
  records: [],
  expectedStudents: [{ id: 's1', fullName: 'Hasan', code: '1' }],
});
const month = (runId: string, period: string, status: string, totalNet: string) => ({
  runId,
  period,
  status,
  totalNet,
});

const REPLIES: [RegExp, (path: string) => unknown][] = [
  [
    /^\/lessons\?/,
    (path) => {
      const q = new URLSearchParams(path.split('?')[1]);
      const [from, to] = [q.get('from') ?? '', q.get('to') ?? ''];
      return LESSONS.filter((l) => l.date >= from && l.date <= to);
    },
  ],
  [/^\/attendance\/lessons\//, (path) => attendance(path.split('/')[3] ?? '')],
  [
    /^\/students\?/,
    () => ({
      items: [student('s1', 'Hasan Valiyev', true), student('s2', 'Oʻtkir Nazarov', false)],
      nextCursor: null,
    }),
  ],
  [
    /^\/attendance\/month-summary/,
    () => ({ items: [{ studentId: 's1', present: 1, absent: 4, late: 0, excused: 0 }] }),
  ],
  [
    /^\/teacher-codes/,
    () => ({
      items: [
        { studentId: 's1', fullName: '', code: 105, suggested: null },
        { studentId: 's2', fullName: '', code: null, suggested: 106 },
      ],
    }),
  ],
  [/^\/chat\/waiting-count/, () => ({ waitingCount: 3 })],
  [
    /^\/results\/overview/,
    () => ({ total: { attendancePct: 89.7, testPct: 75.4, attention: 10 }, rows: [] }),
  ],
  [
    /^\/payroll\/my/,
    () => [
      month('m2', '2026-11', 'draft', '4140000'),
      month('m1', '2026-10', 'approved', '5760000'),
    ],
  ],
  [
    /^\/reports\/revenue\/my/,
    () => ({ items: [{ id: 'g1', name: 'IELTS B2', totalRevenue: '6400000' }] }),
  ],
  [/^\/tests\/mine/, () => [OPEN_TEST]],
];
const OPEN_TEST = {
  id: 't1',
  title: '5-mavzu: kasrlar',
  date: TODAY,
  mode: 'online',
  state: 'open',
  opensAt: null,
  closesAt: '2026-11-17T20:00:00+05:00',
  questionCount: 10,
  groups: [{ id: 'g1', name: 'IELTS B2' }],
  students: 0,
  audience: 11,
  submitted: 3,
  averagePercent: null,
};

const wideMedia = (q: string) => ({
  matches: q.includes('min-width'),
  addEventListener: () => undefined,
  removeEventListener: () => undefined,
});

function open(replies: typeof REPLIES = [], wide = false) {
  setupApi({});
  const base = globalThis.fetch;
  vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
    const path = String(url).replace('/api', '');
    const hit = [...replies, ...REPLIES].find(([re]) => re.test(path));
    if (hit) {
      const body = hit[1](path);
      return body instanceof Response ? body : json(200, body);
    }
    const r = await base(url, init);
    if (path !== '/auth/me') return r;
    return json(200, { ...((await r.json()) as object), permissions: PERMISSIONS });
  });
  narrow();
  if (wide) vi.stubGlobal('matchMedia', wideMedia);
  render(<App webApp={appWebApp({ platform: 'android' })} clock={CLOCK} />);
}
const tab = async (name: string) =>
  fireEvent.click(
    await within(await screen.findByRole('navigation')).findByRole('button', {
      name: new RegExp(`^${name}`),
    }),
  );

beforeEach(() => localStorage.setItem('lg_groups_moved', '1'));
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('T-557 «Bugun» (MT-01)', () => {
  it('ketayotgan dars tepada, belgilanmagani «Belgilash» bilan, eʼtibor sonlari joyida', async () => {
    open();
    expect(await screen.findByText(t.teacherHome.now)).toBeTruthy();
    expect(await screen.findByText('Bugun 2 ta dars · 1 oʻquvchi')).toBeTruthy();
    const mark = t.staffHome.markLabel.replace('{group}', 'IELTS B2').replace('{time}', '08:00');
    expect(screen.getByRole('button', { name: mark })).toBeTruthy();
    const row = async (text: string) => (await screen.findByText(text)).closest('button');
    expect((await row(OPEN_TEST.title))?.textContent).toContain('3/11');
    expect((await row(OPEN_TEST.title))?.textContent).toContain('ertaga 20:00 gacha');
    expect((await row(t.teacherHome.behind))?.textContent).toContain('10');
    expect((await row(t.todo.chatHint))?.textContent).toContain('3');
    expect(screen.getByText('89,7%')).toBeTruthy();
    expect(screen.getByText('75,4%')).toBeTruthy();
  });

  it('darslar yuklanmasa ham sahifa ishlaydi: qayta urinish va tezkor tugmalar', async () => {
    open([[/^\/lessons\?/, () => json(500, { code: 'INTERNAL' })]]);
    expect(await screen.findByText(t.staffHome.failed, {}, { timeout: 8000 })).toBeTruthy();
    expect(screen.getByRole('button', { name: t.teacherHome.actions.payroll })).toBeTruthy();
  }, 12_000);

  it('guruhlar koʻchgani bir marta aytiladi', async () => {
    localStorage.removeItem('lg_groups_moved');
    open();
    await screen.findByText(t.teacherHome.moved);
    fireEvent.click(screen.getByRole('button', { name: t.desk.close }));
    expect(screen.queryByText(t.teacherHome.moved)).toBeNull();
    cleanup();
    open();
    await screen.findByText(t.teacherHome.now);
    expect(screen.queryByText(t.teacherHome.moved)).toBeNull();
  });
});

describe('T-557 «Davomat» (MT-17)', () => {
  it('FR-ATT-5: ketayotgani ham belgilanadi; oldingi kunlardan qolgani ostida', async () => {
    open();
    await tab(t.tabs.attendance);
    expect(await screen.findByText(t.teacherDay.old)).toBeTruthy();
    expect(screen.getByText(t.teacherDay.waiting.replace('{n}', '2'))).toBeTruthy();
    expect(screen.getAllByText(t.staffHome.mark)).toHaveLength(3);
    expect(screen.getByText('Shanba, 14-noyabr')).toBeTruthy();
  });

  it('holat olinmasa «Belgilanmagan dars yoʻq» deyilmaydi; dars baribir ochiladi', async () => {
    open([[/^\/attendance\/lessons\//, () => json(403, { code: 'FORBIDDEN' })]]);
    await tab(t.tabs.attendance);
    expect(await screen.findAllByText('IELTS B2')).toHaveLength(2);
    expect(screen.queryByText(t.teacherDay.allDone)).toBeNull();
  });
});

describe('T-557 «Oʻquvchilar» (MT-04)', () => {
  it('guruhlar va hamma oʻquvchi; begona guruh nomi yoʻq; kod bilan topiladi', async () => {
    open();
    await tab(t.tabs.students);
    expect(await screen.findByText('B2 · 4 ta kelmadi')).toBeTruthy();
    expect(screen.getByText('B2 · botda yoʻq')).toBeTruthy();
    expect(screen.getByText('2 kishi, 1 guruh')).toBeTruthy();
    expect(screen.queryByText(/Boshqa ustoz/)).toBeNull();
    const search = screen.getByPlaceholderText(t.teacherStudents.search);
    fireEvent.change(search, { target: { value: '105' } });
    expect(await screen.findByText('B2 · 4 ta kelmadi · titul kodi 105')).toBeTruthy();
    expect(screen.queryByText('Oʻtkir Nazarov')).toBeNull();
    fireEvent.change(search, { target: { value: "o'tkir" } });
    expect(screen.getByText('Oʻtkir Nazarov')).toBeTruthy();
    fireEvent.change(search, { target: { value: 'yoʻq odam' } });
    expect(screen.getByText(t.teacherStudents.notFound)).toBeTruthy();
  });

  it('roʻyxat kelmasa — guruhlar ishlaydi; «Ulash» xatosi yoziladi', async () => {
    open([[/^\/students\?/, () => json(403, { code: 'FORBIDDEN' })]]);
    await tab(t.tabs.students);
    expect(await screen.findByText('IELTS B2')).toBeTruthy();
    expect(await screen.findByRole('button', { name: t.states.retry })).toBeTruthy();
    cleanup();
    open([[/guardian-invite$/, () => json(403, { code: 'FORBIDDEN' })]]);
    await tab(t.tabs.students);
    fireEvent.click(await screen.findByText(t.teacherStudents.invite));
    expect(await screen.findByRole('alert')).toBeTruthy();
  });

  it('T-558: «Ulash» — ota-onasi uchun QR va havola shu yerda ochiladi', async () => {
    const url = `https://t.me/lg_bot?start=gi_${'a'.repeat(32)}`;
    open([[/guardian-invite$/, () => json(200, { url, expiresAt: '2026-11-25T00:00:00.000Z' })]]);
    await tab(t.tabs.students);
    fireEvent.click(await screen.findByText(t.teacherStudents.invite));
    const sheet = await screen.findByRole('dialog', { name: t.invites.title });
    expect(await within(sheet).findByRole('img', { name: 'QR: Oʻtkir Nazarov' })).toBeTruthy();
    expect(within(sheet).getByRole('button', { name: t.invites.send })).toBeTruthy();
  });
});

describe('T-557 «Yana» va «Oyligim» (MT-11, MT-18)', () => {
  it('xabarlar soni, oylik; oldingi oylar va guruhlar tushumi «Oyligim»da (FR-SAL-4, BR-49)', async () => {
    open();
    await tab(t.tabs.more);
    const chat = (await screen.findByText(t.teacherMore.chatHint)).closest('button');
    await waitFor(() => expect(chat?.textContent).toContain('3'));
    expect(await screen.findByText('Noyabr, hisoblanyapti')).toBeTruthy();
    fireEvent.click(screen.getByText(t.teacherMore.payroll));
    expect(await screen.findByText('noyabr, hisoblanyapti')).toBeTruthy();
    expect(screen.getByText('Tasdiqlangan')).toBeTruthy();
    expect(await screen.findByText(/Guruhlarim tushumi/)).toBeTruthy();
  });

  it('T-573, kompyuter: oʻquvchi oʻngda ochiladi, roʻyxat va qidiruv chapda qoladi, qatori belgilanadi', async () => {
    open([], true);
    const side = await screen.findByRole('navigation', { name: 'Boʻlimlar' });
    // Telefondagi «Yana»da bor — yon menyuda ham.
    expect(within(side).getByText(t.teacherHome.actions.announce, { exact: false })).toBeTruthy();
    await tab(t.tabs.students);
    const input = await screen.findByPlaceholderText<HTMLInputElement>(t.teacherStudents.search);
    fireEvent.change(input, { target: { value: 'Has' } });
    fireEvent.click(await screen.findByRole('button', { name: /Hasan Valiyev/ }));
    await waitFor(() =>
      expect(
        screen.getByRole('button', { name: /Hasan Valiyev/ }).getAttribute('aria-current'),
      ).toBe('true'),
    );
    expect(screen.getByPlaceholderText<HTMLInputElement>(t.teacherStudents.search).value).toBe(
      'Has',
    );
  });
});

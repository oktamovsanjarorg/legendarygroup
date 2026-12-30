import type { DayAttendance, GroupDetail } from '@lg/contracts';
import { miniappMessages as t } from '@lg/i18n';
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from './app.js';
import { fixedClock } from './data/clock.js';
import { group, groupItem, roster } from './screens/staff/org-mock.js';
import { json } from './teacher-flow-helpers.test-util.js';
import { appWebApp, narrow } from './test-webapp.js';

const c = t.staffGroups;
const G = '01900000-0000-7000-8000-0000000000a1';
const TODAY = '2026-11-25'; // chorshanba — dars kuni
const ALL = [
  'group.view',
  'group.manage',
  'student.view',
  'attendance.edit_past',
  'attendance.mark',
  'announcement.send',
  'test.manage',
  'results.view',
];

let permissions: string[];
let asked: string[];
let failing: string | null;
let detail: GroupDetail;

const name = '9-A matematika';
const day: DayAttendance = {
  date: TODAY,
  lessons: [
    {
      lessonId: 'l1',
      groupId: G,
      groupName: name,
      teacherName: 'Karimov Anvar',
      startTime: '15:00',
      endTime: '16:30',
      cancelled: false,
      expected: 11,
      marked: 0,
      came: 0,
    },
    {
      lessonId: 'l2',
      groupId: 'boshqa',
      groupName: 'Kimyo',
      teacherName: null,
      startTime: '09:00',
      endTime: '10:30',
      cancelled: false,
      expected: 5,
      marked: 5,
      came: 5,
    },
  ],
  absentees: [],
};

const numbers = {
  id: G,
  name,
  hint: null,
  groups: 1,
  students: 11,
  lessons: 12,
  attendancePct: 87.6,
  homeworkPct: 77.6,
  homeworkMissing: 0,
  activityPct: null,
  testPct: 76.7,
  attention: 0,
};

function groupPart(path: string): unknown {
  if (path === '/groups?status=finished') return [];
  if (path.startsWith('/groups?')) return [{ ...groupItem, id: G, name }];
  if (path === '/groups/student-counts') return { counts: { [G]: 11 } };
  if (path === `/groups/${G}`) return detail;
  if (path === `/groups/${G}/students`) return { items: roster };
  return undefined;
}

function get(path: string): unknown {
  const user = { id: 'u1', fullName: 'Ali Valiyev', roles: ['admin'], activeRole: 'admin' };
  if (path === '/auth/telegram') return { next: 'done', accessToken: 't', user };
  if (path === '/auth/me') return { ...user, phone: '+998901112233', permissions };
  if (path.startsWith('/lessons?')) return [];
  if (path.startsWith('/attendance/day?')) return day;
  if (path.startsWith('/results/overview?')) return { rows: [numbers], total: numbers };
  if (path.startsWith('/tests/mine')) return [];
  if (path === '/courses') return [];
  if (path.startsWith('/announcements/preview'))
    return { recipientCount: 16, blockedCount: 0, sampleRecipients: [] };
  return groupPart(path);
}

beforeEach(() => {
  permissions = ALL;
  asked = [];
  failing = null;
  detail = { ...group, id: G, name };
  narrow();
  vi.stubGlobal('fetch', async (url: string) => {
    const path = String(url).replace('/api', '');
    asked.push(path);
    if (path === failing) return json(500, { code: 'INTERNAL_ERROR' });
    const known = get(path);
    return known ? json(200, known) : json(404, { code: 'NOT_FOUND' });
  });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const button = (x: string | RegExp) => screen.getByRole('button', { name: x });
const tab = (x: string) => screen.getByRole('radio', { name: x });
async function openGroup() {
  const wa = appWebApp();
  render(<App webApp={wa} clock={fixedClock(`${TODAY}T17:00:00+05:00`)} />);
  await screen.findByRole('navigation');
  await userEvent.click(button(t.stabs.more));
  await userEvent.click(await screen.findByRole('button', { name: new RegExp(`^${c.title}`) }));
  await userEvent.click(await screen.findByRole('button', { name: new RegExp(name) }));
  await screen.findByRole('heading', { name });
  return wa;
}

describe('T-570 Guruh ichi (MS-12)', () => {
  it('bugungi dars — shu guruhniki; oy raqamlari «Natijalar»dagi qatordan', async () => {
    await openGroup();
    expect(await screen.findByText(c.now.unmarked)).toBeTruthy();
    expect(screen.getByText('11 oʻquvchi')).toBeTruthy();
    expect(await screen.findByText('87,6%')).toBeTruthy();
    expect(asked).toContain('/results/overview?by=group&from=2026-11-01&to=2026-11-30');
  });

  it('boʻlim «Orqaga» qaytganda ham ochiq turadi', async () => {
    const wa = await openGroup();
    await userEvent.click(tab(c.tabs.setup));
    await userEvent.click(await screen.findByRole('button', { name: new RegExp(c.priceRoom) }));
    await screen.findByLabelText(c.name);
    act(() => wa.BackButton.click());
    await waitFor(() => expect(tab(c.tabs.setup).getAttribute('aria-checked')).toBe('true'));
  });

  it('eʼlon shu guruh tanlangan holda ochiladi', async () => {
    await openGroup();
    await userEvent.click(button(c.announce));
    await waitFor(() =>
      expect(asked.some((x) => x.startsWith('/announcements/preview') && x.includes(G))).toBe(true),
    );
  });

  it('«Testlar»: guruh natijalari va testlar; `test.manage` yoʻq — testlar soʻralmaydi', async () => {
    await openGroup();
    await userEvent.click(tab(c.tabs.tests));
    expect(await screen.findByText(t.testsHub.empty)).toBeTruthy();
    expect(button(new RegExp(c.journalRow))).toBeTruthy();
    expect(button(new RegExp(t.testsHub.paperScores))).toBeTruthy();
    cleanup();
    asked = [];
    permissions = ['group.view'];
    await openGroup();
    await userEvent.click(tab(c.tabs.tests));
    expect(button(new RegExp(c.journalRow))).toBeTruthy();
    expect(asked.some((x) => x.startsWith('/tests/mine'))).toBe(false);
  });

  it('ruxsatlar: faqat koʻradigan xodimda davomat, taklif, eʼlon va oʻzgartirish yoʻq', async () => {
    permissions = ['group.view'];
    await openGroup();
    expect(screen.queryByText(c.now.unmarked)).toBeNull();
    expect(asked.some((x) => x.startsWith('/attendance/day'))).toBe(false);
    for (const x of [c.announce, c.monthAttendance, t.invites.groupAction])
      expect(screen.queryByRole('button', { name: x })).toBeNull();
    await userEvent.click(tab(c.tabs.setup));
    expect(screen.queryByText(c.priceRoom)).toBeNull();
    expect(screen.getByText(c.info)).toBeTruthy();
  });

  it('oʻquvchilar yuklanmasa — shu joyda xato va «Qayta urinish»; qolgani ishlaydi', async () => {
    failing = `/groups/${G}/students`;
    await openGroup();
    const retry = await screen.findByRole('button', { name: t.states.retry }, { timeout: 4000 });
    failing = null;
    await userEvent.click(retry);
    expect(await screen.findByText('Aliyev Jasur')).toBeTruthy();
  });
});

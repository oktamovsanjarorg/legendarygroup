import type { EnrollmentDto, StudentDetail } from '@lg/contracts';
import { webMessages as t } from '@lg/i18n';
import { cleanup, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { type Call, fakeApi, json, renderApp } from '../../test/app.js';

const SID = '0190a000-0000-7000-8000-0000000000f1';
const EID = '0190a000-0000-7000-8000-0000000000f2';
const GID = '0190a000-0000-7000-8000-0000000000f3';
const c = t.studentCard.setup;

const detail = {
  id: SID,
  code: 10002,
  fullName: 'Karimova Laylo',
  birthDate: null,
  phone: null,
  archivedAt: null,
  gender: null,
  school: null,
  grade: null,
  source: null,
  notes: null,
  photoFileId: null,
  guardians: [],
  accessCodeSet: false,
  telegramLinked: false,
  createdAt: '2026-11-01T05:00:00Z',
  updatedAt: '2026-11-01T05:00:00Z',
} as unknown as StudentDetail;

const enrollment = {
  id: EID,
  studentId: SID,
  group: { id: GID, name: 'IELTS B2' },
  startDate: '2026-12-01',
  endDate: null,
  endReason: null,
  discountPercent: null,
  state: 'active',
  freezes: [],
} as EnrollmentDto;

const handler = (done: boolean) => (call: Call) => {
  if (call.path === `/students/${SID}`) return json(200, detail);
  if (call.path === `/students/${SID}/enrollments`) return json(200, [enrollment]);
  if (call.path === `/billing/students/${SID}/setup`)
    return call.method === 'POST'
      ? json(200, { done: true, period: '2026-12' })
      : json(200, { done, period: '2026-12' });
  if (call.path === `/groups/${GID}`) return json(200, { id: GID, monthlyPrice: '500000' });
  return json(200, []);
};

describe('W-06 boshlangʻich holat (T-145, Q-94)', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-06T10:00:00+05:00'));
  });
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('kelgan sana oktyabr, noyabr toʻlanmagan → POST setup', async () => {
    const calls = fakeApi(['student.view', 'student.manage'], handler(false));
    renderApp(`/students/${SID}`);
    await userEvent.click(await screen.findByRole('button', { name: c.open }));
    const date = await screen.findByLabelText(c.startDate);
    await userEvent.clear(date);
    await userEvent.type(date, '2026-10-15');
    await userEvent.click(await screen.findByLabelText(/Noyabr.*Toʻlanmagan|noyabr.*toʻlanmagan/i));
    await userEvent.click(screen.getByRole('button', { name: t.common.save }));
    await waitFor(() =>
      expect(calls.find((x) => x.method === 'POST')?.body).toEqual({
        enrollments: [{ enrollmentId: EID, startDate: '2026-10-15' }],
        openingDebts: [{ enrollmentId: EID, period: '2026-11', amount: '500000' }],
      }),
    );
  });

  it('hisob allaqachon boshlangan — tugma yoʻq', async () => {
    fakeApi(['student.view', 'student.manage'], handler(true));
    renderApp(`/students/${SID}`);
    await screen.findByText('Karimova Laylo');
    expect(screen.queryByRole('button', { name: c.open })).toBeNull();
  });
});

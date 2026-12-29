import type { StudentDetail } from '@lg/contracts';
import { webMessages as t } from '@lg/i18n';
import { cleanup, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { type Call, fakeApi, json, renderApp } from '../../test/app.js';

const SID = '0190a000-0000-7000-8000-0000000000e1';
const c = t.studentCard;

const detail = (telegramLinked: boolean): StudentDetail => ({
  id: SID,
  code: 10001,
  fullName: 'Aliyev Jasur',
  birthDate: '2011-04-17',
  phone: null,
  archivedAt: null,
  gender: 'male',
  school: '64-maktab',
  grade: '9-sinf',
  source: 'instagram',
  notes: null,
  photoFileId: null,
  guardians: [],
  telegramLinked,
  createdAt: '2026-11-01T05:00:00Z',
  updatedAt: '2026-11-01T05:00:00Z',
});
const handler = (s: StudentDetail) => (call: Call) =>
  json(200, call.path === `/students/${SID}` ? s : call.method === 'GET' ? [] : { success: true });
const unlinkCall = { method: 'POST', path: `/students/${SID}/telegram-unlink`, body: undefined };

describe('W-06 oʻquvchining Telegrami (T-126 D6)', () => {
  beforeEach(() => {
    vi.stubGlobal('confirm', () => true);
  });
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it('ulanmagan — holat koʻrinadi, uzish yoʻq', async () => {
    fakeApi(['student.view', 'student.manage'], handler(detail(false)));
    renderApp(`/students/${SID}`);
    expect(await screen.findByText(c.studentTelegram)).toBeTruthy();
    expect(screen.getByText(c.notLinked)).toBeTruthy();
    expect(screen.queryByRole('button', { name: c.unlinkTelegram })).toBeNull();
  });

  it('ulangan — tasdiqdan keyin uziladi; bekor qilinsa soʻrov ketmaydi', async () => {
    const calls = fakeApi(['student.view', 'student.manage'], handler(detail(true)));
    renderApp(`/students/${SID}`);
    const button = await screen.findByRole('button', { name: c.unlinkTelegram });
    vi.stubGlobal('confirm', () => false);
    await userEvent.click(button);
    expect(calls).not.toContainEqual(unlinkCall);
    vi.stubGlobal('confirm', () => true);
    await userEvent.click(button);
    await waitFor(() => expect(calls).toContainEqual(unlinkCall));
  });

  it('student.manage yoʻq — faqat holat', async () => {
    fakeApi(['student.view'], handler(detail(true)));
    renderApp(`/students/${SID}`);
    expect(await screen.findByText(c.studentTelegram)).toBeTruthy();
    expect(screen.queryByRole('button', { name: c.unlinkTelegram })).toBeNull();
  });
});

import { miniappMessages as t } from '@lg/i18n';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from './app.js';
import { attempt, item, NOW, stubApi, type Handler } from './student-tests.test-util.js';
import { CLOCK, json } from './teacher-flow-helpers.test-util.js';
import { appWebApp, narrow } from './test-webapp.js';

const m = t.onlineTest;

afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.unstubAllGlobals();
});

async function openTest(overrides: Record<string, Handler>) {
  narrow();
  const calls = stubApi(overrides);
  const wa = appWebApp();
  wa.storage.set('lg_intro_student', '1');
  render(<App webApp={wa} clock={CLOCK} />);
  fireEvent.click(await screen.findByRole('button', { name: t.tabs.tests }));
  fireEvent.click(await screen.findByRole('button', { name: m.start }));
  return { wa, calls };
}

const saves = (calls: ReturnType<typeof stubApi>) =>
  calls.filter((c) => c.method === 'PUT').map((c) => c.body);

const pressed = (name: string) =>
  screen.getByRole('button', { name }).getAttribute('aria-pressed') === 'true';

const saved = (seq: number) =>
  json(200, { saved: true, clientSeq: seq, deadlineAt: attempt.deadlineAt, serverNow: NOW });

describe('BR-45 testdan chiqib qaytish', () => {
  it('javoblar koʻrinadi, keyingi saqlash serverdagidan yangi tartib raqami bilan ketadi', async () => {
    const { wa, calls } = await openTest({ 'GET /tests/t1/attempt': () => json(200, attempt) });
    fireEvent.click(await screen.findByRole('button', { name: '1. A' }));
    await waitFor(() => expect(saves(calls)).toHaveLength(1), { timeout: 3000 });
    await screen.findByText(m.saved);

    act(() => wa.BackButton.click());
    await screen.findByRole('heading', { name: t.testsHub.title });
    fireEvent.click(screen.getByRole('button', { name: m.start }));
    await screen.findByText(m.progress.replace('{done}', '1').replace('{total}', '3'));
    await screen.findByRole('button', { name: '1. A' });
    expect(pressed('1. A')).toBe(true);

    fireEvent.click(screen.getByRole('button', { name: '2. B' }));
    await waitFor(() => expect(saves(calls)).toHaveLength(2), { timeout: 3000 });
    expect(saves(calls)[1]).toEqual({ clientSeq: 2, answers: { '2': 'b' } });
  });

  it('server eskirgan deb olmasa — javob yoʻqolmaydi, yangi raqam bilan qayta ketadi', async () => {
    const { calls } = await openTest({
      'GET /tests/t1/attempt': () => json(200, attempt),
      'PUT /tests/t1/attempt/answers': (b) =>
        (b?.clientSeq ?? 0) > 5
          ? saved(b?.clientSeq ?? 0)
          : json(200, { saved: false, clientSeq: 5, deadlineAt: null, serverNow: NOW }),
    });
    fireEvent.click(await screen.findByRole('button', { name: '1. A' }));
    await waitFor(() => expect(saves(calls)).toHaveLength(2), { timeout: 4000 });
    expect(saves(calls)[1]).toEqual({ clientSeq: 6, answers: { '1': 'a' } });
    expect(await screen.findByText(m.saved)).toBeTruthy();
  });
});

describe('boshlash oynasi', () => {
  it('test nomi, savollar soni va vaqt yozilgan', async () => {
    const { wa } = await openTest({});
    await waitFor(() => expect(wa.MainButton.params.text).toBe(m.start));
    expect(screen.getByText('Mock test 1')).toBeTruthy();
    for (const text of ['3', m.startQuestions, '30', m.startMinutes, m.once])
      expect(screen.getByText(text)).toBeTruthy();
  });

  it('tugagan test havola orqali ochilsa «Boshlash» chiqmaydi', async () => {
    narrow();
    stubApi({ 'GET /tests/online/mine': () => json(200, [{ ...item, state: 'closed' }]) });
    const wa = appWebApp({ startParam: 'otst_t1' });
    wa.storage.set('lg_intro_student', '1');
    render(<App webApp={wa} clock={CLOCK} />);
    expect(await screen.findByText(m.endedTitle)).toBeTruthy();
    expect(wa.MainButton.params.is_visible).toBeFalsy();
  });
});

describe('vaqt tugagach yetib bormagan javoblar', () => {
  it('natijada nechta javob yuborilmagani aytiladi', async () => {
    let closed = false;
    await openTest({
      'GET /tests/t1/attempt': () =>
        json(
          200,
          closed
            ? {
                ...attempt,
                status: 'expired',
                score: {
                  rawMilli: '0',
                  maxMilli: '3000',
                  percent: 0,
                  scaled: 0,
                  grade: null,
                  correct: 0,
                  wrong: 0,
                  blank: 3,
                },
              }
            : attempt,
        ),
      'PUT /tests/t1/attempt/answers': () => {
        closed = true;
        return json(409, { code: 'ATTEMPT_CLOSED' });
      },
    });
    fireEvent.click(await screen.findByRole('button', { name: '1. A' }));
    expect(
      await screen.findByText(m.lostAnswers.replace('{n}', '1'), {}, { timeout: 4000 }),
    ).toBeTruthy();
  });
});

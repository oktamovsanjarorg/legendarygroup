import { appWebApp } from './test-webapp.js';
import { miniappMessages as t } from '@lg/i18n';
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from './app.js';
import { CLOCK, openGroupTests, setupApi } from './teacher-flow-helpers.test-util.js';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('Ustoz MT-07 testlar ro‘yxati va yaratish (T-302)', () => {
  it('1) ro‘yxat → test yaratish oqimi', async () => {
    const calls = setupApi({ tests: [] });
    const wa = appWebApp();
    render(<App webApp={wa} clock={CLOCK} />);

    await openGroupTests();

    expect(await screen.findByText(t.testsHub.empty)).toBeTruthy();
    await userEvent.click(screen.getByText(t.testsHub.paperScores));

    // MT-07a forma: nom va maks. ball ustoz kiritadi (maket: "Mock IELTS — Reading · maks. 40 ball").
    await screen.findByText(t.testCreate.title);
    expect(wa.MainButton.params.is_active).toBe(false);
    await userEvent.type(screen.getByLabelText(t.testCreate.name), '  Mock IELTS — Reading ');
    await userEvent.type(screen.getByLabelText(t.testCreate.maxScore), '40');
    await waitFor(() => expect(wa.MainButton.params.is_active).toBe(true));
    act(() => wa.MainButton.click());

    await waitFor(() =>
      expect(calls.some((c) => c.method === 'POST' && c.path === '/tests')).toBe(true),
    );
    const postCall = calls.find((c) => c.method === 'POST' && c.path === '/tests');
    expect(postCall?.body).toMatchObject({
      groupId: 'g1',
      title: 'Mock IELTS — Reading',
      date: '2026-11-16',
      maxScore: 40,
    });
    expect(await screen.findByText(t.testImport.title)).toBeTruthy();
  });

  it('yordamchi ustoz ham qogʻoz test ochadi (T-535; ilgari Q-62 boʻyicha faqat asosiy)', async () => {
    setupApi({ isAssistant: true, tests: [] });
    render(<App webApp={appWebApp()} clock={CLOCK} />);
    await openGroupTests();
    await userEvent.click(await screen.findByText(t.testsHub.paperScores));
    expect(await screen.findByText(t.testCreate.title)).toBeTruthy();
  });
});

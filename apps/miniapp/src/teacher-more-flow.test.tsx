import { appWebApp } from './test-webapp.js';
import { miniappMessages as t } from '@lg/i18n';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from './app.js';
import { announceGroups } from './pages/teacher-pick.js';
import type { TeacherGroup } from './screens/teacher/groups.js';
import { CLOCK, setupApi } from './teacher-flow-helpers.test-util.js';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

/** `setupApi` ustiga — oylik roʻyxati boʻsh. */
const withPayroll = () => {
  const base = globalThis.fetch;
  vi.stubGlobal('fetch', async (url: string, init?: RequestInit) =>
    String(url).endsWith('/payroll/my')
      ? new Response('[]', { status: 200, headers: { 'content-type': 'application/json' } })
      : base(url, init),
  );
};

const openMore = async () => {
  withPayroll();
  render(<App webApp={appWebApp()} clock={CLOCK} />);
  await userEvent.click(await screen.findByRole('button', { name: t.tabs.more }));
};

describe('T-218 ustoz «Yana»: natijalar, eʼlon, oylik, sozlamalar', () => {
  it('«Yana»da barcha bandlar bor; «Testlar» bu yerda emas — pastki menyuda (T-535)', async () => {
    setupApi({});
    await openMore();
    for (const label of [t.payroll.results, t.payroll.announce, t.payroll.settings]) {
      expect(await screen.findByText(label)).toBeTruthy();
    }
    await userEvent.click(screen.getByRole('button', { name: t.tabs.tests }));
    expect(await screen.findByText(t.testsHub.empty)).toBeTruthy();
  });

  it('bitta (asosiy) guruh — «Eʼlon yuborish» guruh eʼloniga ochiladi', async () => {
    setupApi({});
    await openMore();
    await userEvent.click(await screen.findByText(t.payroll.announce));
    expect(await screen.findByText(t.announce.title)).toBeTruthy();
  });

  it('yordamchi ustozda eʼlon guruhi yoʻq — tushuntirish (Q-62)', async () => {
    setupApi({ isAssistant: true });
    await openMore();
    await userEvent.click(await screen.findByText(t.payroll.announce));
    expect(await screen.findByText(t.pickGroup.announceEmpty)).toBeTruthy();
    await waitFor(() => expect(screen.queryByText(t.announce.title)).toBeNull());
  });

  it('eʼlon uchun faqat asosiy ustoz guruhlari', () => {
    const g = (id: string, role: TeacherGroup['role']): TeacherGroup => ({
      id,
      name: id,
      courseName: 'Kurs',
      studentCount: 1,
      role,
    });
    const groups = [g('a', 'main'), g('b', 'assistant'), g('c', 'main')];
    expect(announceGroups(groups).map((x) => x.id)).toEqual(['a', 'c']);
  });
});

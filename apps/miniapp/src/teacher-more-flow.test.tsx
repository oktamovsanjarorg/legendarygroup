import { appWebApp } from './test-webapp.js';
import { miniappMessages as t } from '@lg/i18n';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from './app.js';
import { pickable } from './pages/teacher-pick.js';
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

describe('T-218 ustoz «Yana»: natijalar, testlar, eʼlon, oylik, sozlamalar', () => {
  it('«Yana»da barcha bandlar bor; bitta guruh — «Testlar» toʻgʻridan-toʻgʻri guruh testlariga', async () => {
    setupApi({});
    await openMore();
    for (const label of [t.payroll.results, t.payroll.announce, t.payroll.settings]) {
      expect(await screen.findByText(label)).toBeTruthy();
    }
    await userEvent.click(screen.getByText(t.payroll.tests));
    expect(await screen.findByText(t.tests.empty)).toBeTruthy();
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

  it('eʼlon uchun faqat asosiy ustoz guruhlari, testlar uchun hammasi', () => {
    const g = (id: string, role: TeacherGroup['role']): TeacherGroup => ({
      id,
      name: id,
      courseName: 'Kurs',
      studentCount: 1,
      role,
    });
    const groups = [g('a', 'main'), g('b', 'assistant'), g('c', 'main')];
    expect(pickable('announce', groups).map((x) => x.id)).toEqual(['a', 'c']);
    expect(pickable('tests', groups)).toHaveLength(3);
  });
});

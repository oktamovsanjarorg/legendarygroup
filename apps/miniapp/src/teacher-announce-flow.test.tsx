import { appWebApp } from './test-webapp.js';
import { miniappMessages as t } from '@lg/i18n';
import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from './app.js';
import { CLOCK, setupApi } from './teacher-flow-helpers.test-util.js';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('Ustoz MT-10 e‘lon va yordamchi ustoz cheklovlari (T-305, Q-62)', () => {
  it('3) e‘lon → tasdiq → POST /announcements 1 marta', async () => {
    const calls = setupApi({});
    const wa = appWebApp();
    render(<App webApp={wa} clock={CLOCK} />);

    await userEvent.click(await screen.findByRole('button', { name: t.tabs.students }));
    await userEvent.click(await screen.findByText('IELTS B2'));
    // Yon menyuda ham shu nom bor — guruh sahifasidagisi kerak.
    await userEvent.click(
      await within(await screen.findByRole('main')).findByText(t.groups.tileAnnounce),
    );

    await within(await screen.findByRole('main')).findByText(t.announce.title);
    const textarea = screen.getByPlaceholderText(t.announce.placeholder);
    await userEvent.type(textarea, 'Ertaga dars 15:00 da boshlanadi.');

    await waitFor(() => expect(wa.MainButton.params.is_active).toBe(true));
    act(() => wa.MainButton.click());

    const sheet = within(await screen.findByRole('dialog'));
    const confirmBtn = sheet.getByRole('button', { name: t.announce.confirm });
    await userEvent.click(confirmBtn);

    await waitFor(() =>
      expect(calls.filter((c) => c.method === 'POST' && c.path === '/announcements')).toHaveLength(
        1,
      ),
    );
    const announceCall = calls.find((c) => c.method === 'POST' && c.path === '/announcements');
    expect(announceCall?.body).toMatchObject({
      title: 'IELTS B2 guruhi eʼloni',
      body: 'Ertaga dars 15:00 da boshlanadi.',
      targetType: 'group',
      targetId: 'g1',
    });
  });

  it('4) yordamchi ustozda eʼlon yoʻq (Q-62), test esa beradi (T-535)', async () => {
    setupApi({ isAssistant: true });
    const wa = appWebApp();
    render(<App webApp={wa} clock={CLOCK} />);

    await userEvent.click(await screen.findByRole('button', { name: t.tabs.students }));
    await userEvent.click(await screen.findByText('IELTS B2'));

    const page = within(await screen.findByRole('main'));
    expect(await page.findByText(t.groups.tests)).toBeTruthy();
    expect(page.queryByText(t.groups.tileAnnounce)).toBeNull();

    await userEvent.click(screen.getAllByText(t.groups.tests).at(-1)!);
    expect(await screen.findByRole('button', { name: t.testsHub.new })).toBeTruthy();
  });
});

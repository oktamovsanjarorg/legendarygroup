import { miniappMessages as t } from '@lg/i18n';
import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from './app.js';
import { CLOCK, setupApi } from './teacher-flow-helpers.test-util.js';
import { appWebApp, narrow } from './test-webapp.js';

const m = t.bottomNav;
const find = (name: string | RegExp) => screen.findByRole('button', { name });
const tab = (name: string | RegExp) => screen.queryByRole('button', { name });
/** Eʼlon tugmasi: soni kelguncha «Yuborish», keyin «N kishiga yuborish». */
const SEND = /yuborish$/iu;

beforeEach(narrow);
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

/** Guruh ichidagi «Eʼlon» — tugmali ichki sahifa. */
async function openAnnounce() {
  setupApi({});
  const wa = appWebApp();
  render(<App webApp={wa} clock={CLOCK} />);
  await userEvent.click(await find(t.tabs.students));
  await userEvent.click(await screen.findByText('IELTS B2'));
  const announce = await screen.findByText(t.groups.tileAnnounce);
  // Guruh sahifasida asosiy tugma yoʻq — pastki menyu turadi, oʻz tabi belgilangan.
  expect(tab(t.tabs.students)?.getAttribute('aria-current')).toBe('page');
  expect(tab(m.home)).toBeNull();
  await userEvent.click(announce);
  await find(m.home);
  return wa;
}

describe('Ichki sahifaning pastki qismi (T-565)', () => {
  it('tugmali sahifada «Asosiy» + tugma, menyu yoʻq; «Asosiy» — bosh sahifaga', async () => {
    await openAnnounce();
    expect(tab(t.tabs.students)).toBeNull();
    expect(await find(SEND)).toBeTruthy();
    await userEvent.click(await find(m.home));
    await waitFor(() => expect(tab(t.tabs.today)?.getAttribute('aria-current')).toBe('page'));
    expect(tab(m.home)).toBeNull();
  });

  it('yozilgan matn boʻlsa — avval soʻraladi: qolish yoki saqlamasdan chiqish', async () => {
    const wa = await openAnnounce();
    const text = 'Ertaga dars yoʻq.';
    await userEvent.type(screen.getByPlaceholderText(t.announce.placeholder), text);
    // Yozish paytida «Asosiy» yashirin, sahifaning tugmasi esa joyida.
    expect(tab(m.home)).toBeNull();
    expect(tab(SEND)).toBeTruthy();
    act(() => (document.activeElement as HTMLElement).blur());

    await userEvent.click(await find(m.home));
    const sheet = await screen.findByRole('dialog', { name: m.leaveTitle });
    await userEvent.click(within(sheet).getByRole('button', { name: m.stay }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByDisplayValue(text)).toBeTruthy();
    expect(wa.closingConfirmation).toBe(true);

    await userEvent.click(await find(m.home));
    await userEvent.click(await find(m.leave));
    await waitFor(() => expect(tab(t.tabs.today)?.getAttribute('aria-current')).toBe('page'));
  });
});

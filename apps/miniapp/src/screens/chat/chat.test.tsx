import { miniappMessages as t } from '@lg/i18n';
import { TelegramProvider } from '@lg/ui-tg';
import { createFakeWebApp, type FakeWebApp } from '@lg/ui-tg/testing';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { thread, threadRows } from './chat-mock.js';
import { dayTitle, initials } from './kit.js';
import { ChatThreadView } from './thread.js';
import { ChatThreadsView } from './threads.js';

afterEach(cleanup);
const c = t.chat;
const wrap = (ui: ReactNode): FakeWebApp => {
  const wa = createFakeWebApp();
  render(<TelegramProvider webApp={wa}>{ui}</TelegramProvider>);
  return wa;
};
const noop = () => undefined;
const DAYS = { today: '2026-12-12', yesterday: '2026-12-11' };

describe('Xabarlar — yordamchilar (ADR 0012)', () => {
  it('bosh harflar va kun sarlavhasi', () => {
    expect(initials('rustamov anvar')).toBe('RA');
    expect(initials(' ')).toBe('?');
    expect(dayTitle('2026-12-12T05:00:00Z', DAYS.today, DAYS.yesterday)).toBe(c.today);
    expect(dayTitle('2026-12-11T05:00:00Z', DAYS.today, DAYS.yesterday)).toBe(c.yesterday);
    expect(dayTitle('2026-12-01T05:00:00Z', DAYS.today, DAYS.yesterday)).toBe('1-dekabr');
  });
});

describe('MS-37 Xabarlar roʻyxati', () => {
  const view = (over: Partial<Parameters<typeof ChatThreadsView>[0]> = {}) =>
    wrap(
      <ChatThreadsView
        items={threadRows}
        filter="all"
        q=""
        today={DAYS.today}
        onFilter={noop}
        onQ={noop}
        onOpen={noop}
        onNew={noop}
        {...over}
      />,
    );

  it('qatorda farzand, «Siz:», kutish va muammo belgisi; bosilsa — suhbat', () => {
    const onOpen = vi.fn();
    view({ onOpen });
    expect(screen.getByText('👨‍👩‍👧 Ali Rustamov')).toBeTruthy();
    expect(screen.getByText(c.you.trim())).toBeTruthy();
    expect(screen.getByLabelText(c.waitingBadge)).toBeTruthy();
    expect(screen.getByLabelText(c.problemBadge)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Rustamov Anvar/ }));
    expect(onOpen).toHaveBeenCalledWith(threadRows[0]);
  });

  it('filtr va «Yangi xabar»; boʻsh holat filtrga mos', () => {
    const onFilter = vi.fn();
    const onNew = vi.fn();
    view({ items: [], filter: 'waiting', onFilter, onNew });
    expect(screen.getByText(c.empty.waiting)).toBeTruthy();
    fireEvent.click(screen.getByRole('radio', { name: c.filters.problems }));
    expect(onFilter).toHaveBeenCalledWith('problems');
    fireEvent.click(screen.getByRole('button', { name: c.newChat }));
    expect(onNew).toHaveBeenCalled();
  });
});

describe('MS-38 Suhbat', () => {
  const view = (over: Partial<Parameters<typeof ChatThreadView>[0]> = {}) =>
    wrap(
      <ChatThreadView
        thread={thread}
        text=""
        busy={false}
        {...DAYS}
        onText={noop}
        onSend={noop}
        onHandled={noop}
        {...over}
      />,
    );

  it('bot xabari, yetib bormagani, kun ajratgichi; MainButton faqat matn boʻlsa', () => {
    const wa = view();
    expect(screen.getByText(c.undelivered)).toBeTruthy();
    expect(screen.getByText(c.yesterday)).toBeTruthy();
    expect(screen.getByText(c.media.voice)).toBeTruthy();
    expect(wa.MainButton.params.is_visible).toBe(false);
    cleanup();
    const onSend = vi.fn();
    const wa2 = view({ text: 'Salom', onSend });
    expect(wa2.MainButton.params.is_visible).toBe(true);
    wa2.MainButton.click();
    expect(onSend).toHaveBeenCalled();
  });

  it('«Javob shart emas» va qoʻngʻiroq; botga ulanmagan — yozish oʻrniga ogohlantirish', () => {
    const onHandled = vi.fn();
    view({ onHandled });
    fireEvent.click(screen.getByRole('button', { name: c.handled }));
    expect(onHandled).toHaveBeenCalled();
    expect(screen.getByRole('link', { name: c.call }).getAttribute('href')).toBe(
      'tel:+998901112233',
    );
    cleanup();
    view({ thread: { ...thread, waiting: false, person: { ...thread.person, reachable: false } } });
    expect(screen.queryByRole('button', { name: c.handled })).toBeNull();
    expect(screen.getByText(c.unreachable)).toBeTruthy();
    expect(screen.queryByLabelText(c.message)).toBeNull();
  });
});

import { miniappMessages as t } from '@lg/i18n';
import { TelegramProvider } from '@lg/ui-tg';
import { createFakeWebApp } from '@lg/ui-tg/testing';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { draftOf, fullInbox, ME, thread, TODAY } from './chat-mock.js';
import { InboxView } from './inbox.js';
import { EMPTY_FILTER } from './inbox-model.js';
import { ChatThreadView } from './thread.js';

const c = t.chat;
const noop = () => undefined;
const NOBODY = new Set<string>();

/** Keng ekran va sichqoncha (`matches: true`) yoki telefon. */
const screenIs = (desk: boolean) =>
  vi.stubGlobal('matchMedia', () => ({
    matches: desk,
    addEventListener: noop,
    removeEventListener: noop,
  }));

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function Inbox() {
  const [query, setQuery] = useState('');
  return (
    <TelegramProvider webApp={createFakeWebApp()}>
      <InboxView
        data={fullInbox}
        today={TODAY}
        filter={EMPTY_FILTER}
        onFilter={noop}
        search={{ query, onQuery: setQuery, found: NOBODY, loading: false }}
        announcements={null}
        links={[]}
        onOpen={noop}
        sendMany={() => Promise.resolve({ sent: 0, missed: 0 })}
      />
    </TelegramProvider>
  );
}

const Thread = () => (
  <TelegramProvider webApp={createFakeWebApp()}>
    <ChatThreadView thread={thread} me={ME} today={TODAY} draft={draftOf()} onHandled={noop} />
  </TelegramProvider>
);

const focused = () => document.activeElement as HTMLElement;
const press = (key: string, shiftKey = false) => fireEvent.keyDown(focused(), { key, shiftKey });

describe('Xabarlar kompyuterda (T-562)', () => {
  it('↓ ↑ — qidiruvdan qatorlarga va qatorlar boʻylab; ← → — papkalar', () => {
    screenIs(true);
    render(<Inbox />);
    screen.getByRole('searchbox').focus();
    press('ArrowDown');
    expect(focused().textContent).toContain('Nodira Rahimova');
    press('ArrowDown');
    expect(focused().textContent).toContain('Rahimov Sardor');
    press('ArrowUp');
    press('ArrowUp');
    expect(focused().textContent).toContain('Nodira Rahimova');
    screen.getByRole('tab', { name: c.folders.all }).focus();
    press('ArrowRight');
    expect(focused().textContent).toContain(c.folders.unread);
  });

  it('oyna: fokus qidiruvga tushadi, ↓ faqat oyna ichida, Tab chiqib ketmaydi, Esc qaytaradi', () => {
    screenIs(true);
    render(<Inbox />);
    const pen = screen.getByRole('button', { name: c.newChat });
    pen.focus();
    fireEvent.click(pen);
    const dialog = screen.getByRole('dialog');
    expect(focused().tagName).toBe('INPUT');
    expect(dialog.contains(focused())).toBe(true);
    press('ArrowDown');
    expect(dialog.contains(focused())).toBe(true);
    screen.getByRole('button', { name: c.inbox.cancelSelect }).focus();
    press('Tab', true);
    expect(dialog.contains(focused())).toBe(true);
    press('Tab');
    expect(focused()).toBe(screen.getByRole('button', { name: c.inbox.cancelSelect }));
    press('Escape');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(focused()).toBe(pen);
  });

  it('suhbat ochilsa yozish maydoni tayyor; telefonda klaviatura oʻzidan-oʻzi ochilmaydi', () => {
    screenIs(true);
    render(<Thread />);
    expect(focused()).toBe(screen.getByRole('textbox', { name: c.thread.composer }));
    cleanup();
    screenIs(false);
    render(<Thread />);
    expect(focused()).toBe(document.body);
  });
});

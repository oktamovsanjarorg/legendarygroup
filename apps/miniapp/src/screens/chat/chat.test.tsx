import { miniappMessages as t } from '@lg/i18n';
import { TelegramProvider } from '@lg/ui-tg';
import { createFakeWebApp } from '@lg/ui-tg/testing';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { type ReactNode, useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { closeTopSheet } from '../../sheet-back.js';
import { draftOf, fullInbox, idOf, ME, myChat, richThread, thread, TODAY } from './chat-mock.js';
import { InboxView, type InboxProps } from './inbox.js';
import { EMPTY_FILTER } from './inbox-model.js';
import { MyChatView } from './mine.js';
import { ChatThreadView } from './thread.js';

afterEach(cleanup);
const c = t.chat;
const wrap = (ui: ReactNode) =>
  render(<TelegramProvider webApp={createFakeWebApp()}>{ui}</TelegramProvider>);
const noop = () => undefined;
const button = (name: string | RegExp) => screen.getByRole('button', { name });

function Inbox(p: Partial<InboxProps>) {
  const [filter, setFilter] = useState(EMPTY_FILTER);
  const [query, setQuery] = useState('');
  return (
    <InboxView
      data={fullInbox}
      today={TODAY}
      filter={filter}
      onFilter={setFilter}
      search={{ query, onQuery: setQuery, found: new Set(), loading: false }}
      announcements={null}
      links={[]}
      onOpen={noop}
      sendMany={() => Promise.resolve({ sent: 0, missed: 0 })}
      {...p}
    />
  );
}

describe('MS-37 Xabarlar roʻyxati (T-562)', () => {
  it('qatorda kimning ota-onasi, «Siz:», javob kutayotganlar soni; bosilsa — suhbat', () => {
    const onOpen = vi.fn();
    wrap(<Inbox onOpen={onOpen} data={{ ...fullInbox, groups: [] }} />);
    expect(screen.getAllByText('Bekzodning ota-onasi')).toHaveLength(2);
    expect(screen.getAllByText(c.row.you.trim())).toHaveLength(2);
    expect(screen.getByRole('img', { name: c.undelivered.badge })).toBeTruthy();
    expect(screen.getByRole('tab', { name: new RegExp(`^${c.folders.unread} ?3$`) })).toBeTruthy();
    fireEvent.click(button(/Nodira Rahimova.*2$/));
    expect(onOpen).toHaveBeenCalledWith(expect.objectContaining({ userId: idOf(1) }));
  });

  it('tepada Eʼlonlar; «Yetib bormagan» papkasida toʻliq roʻyxatlarga yoʻl', () => {
    const onOpen = vi.fn();
    const links = [{ key: 'botBlocked' as const, onOpen }];
    wrap(<Inbox announcements={{ last: null, onOpen }} links={links} />);
    expect(screen.queryByText(c.undelivered.blocked)).toBeNull();
    fireEvent.click(button(/^Eʼlonlar/));
    fireEvent.click(screen.getByRole('tab', { name: c.folders.undelivered }));
    fireEvent.click(button(new RegExp(c.undelivered.blocked)));
    expect(onOpen).toHaveBeenCalledTimes(2);
  });

  it('filtr: teg darhol qoʻllanadi, yorligʻi bosilsa olib tashlanadi; Telegram «Orqaga» oynani yopadi', async () => {
    wrap(<Inbox />);
    fireEvent.click(button(c.filter.open));
    fireEvent.click(button(c.tags.unlinked));
    expect(button(/Saidov Olim/)).toBeTruthy();
    expect(closeTopSheet()).toBe(true);
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(closeTopSheet()).toBe(false);
    fireEvent.click(button(`${c.filter.clear}: ${c.tags.unlinked}`));
    expect(screen.queryByText('Saidov Olim')).toBeNull();
  });

  it('bir nechtasini tanlash: tanlanganlarga bitta kalit bilan; yetmagani aytiladi', async () => {
    const sendMany = vi.fn(() => Promise.resolve({ sent: 1, missed: 1 }));
    wrap(<Inbox sendMany={sendMany} />);
    fireEvent.click(button(c.filter.open));
    fireEvent.click(button(c.filter.pickMany));
    fireEvent.click(button(/Rahimov Sardor.*1$/));
    fireEvent.click(button(/Aliyev Jasur.*Rasm$/));
    fireEvent.click(button(c.inbox.write));
    fireEvent.change(screen.getByLabelText(c.inbox.text), { target: { value: ' Ertaga dars ' } });
    fireEvent.click(button(c.inbox.send.replace('{n}', '2')));
    await screen.findByText(c.inbox.sentMissed.replace('{n}', '1').replace('{m}', '1'));
    expect(sendMany).toHaveBeenCalledWith({
      userIds: [idOf(2), idOf(5)],
      text: 'Ertaga dars',
      key: expect.any(String) as string,
    });
  });

  it('qidiruv topmasa va roʻyxat boʻsh boʻlsa — tushuntirish', () => {
    wrap(<Inbox />);
    fireEvent.change(screen.getByLabelText(c.inbox.searchLabel), { target: { value: 'zzz' } });
    expect(screen.getByText(c.inbox.searchNothing)).toBeTruthy();
    cleanup();
    wrap(<Inbox data={{ items: [], groups: [], tags: [] }} />);
    expect(screen.getByText(c.inbox.emptyText)).toBeTruthy();
  });
});

describe('MS-38 Suhbat (T-562)', () => {
  const view = (over: Partial<Parameters<typeof ChatThreadView>[0]> = {}) =>
    wrap(
      <ChatThreadView
        thread={thread}
        me={ME}
        today={TODAY}
        draft={draftOf()}
        onHandled={noop}
        {...over}
      />,
    );

  it('kun belgilari, bot xabari va yetkazilgan belgisi; oʻz ismi yozilmaydi', () => {
    view();
    expect(screen.getByText('28-dekabr')).toBeTruthy();
    expect(screen.getByText(c.today)).toBeTruthy();
    expect(screen.getByText(c.thread.bot)).toBeTruthy();
    expect(screen.getByText('17:10 ✓')).toBeTruthy();
    expect(screen.queryByText(ME)).toBeNull();
  });

  it('eʼlon, boshqa xodim ismi, yetmagani sababi bilan, fayl nomi', () => {
    view({ thread: richThread });
    expect(screen.getByText(c.thread.announcement)).toBeTruthy();
    expect(screen.getByText('Sherzod Ustoz')).toBeTruthy();
    expect(screen.getByText(c.thread.botFailed)).toBeTruthy();
    expect(screen.getByText(c.thread.blocked)).toBeTruthy();
    expect(screen.getByText(/maʼlumotnoma\.pdf/)).toBeTruthy();
  });

  it('BR-47: «Javob shart emas» faqat kutayotganda; qoʻngʻiroq va oʻquvchi sahifasi', () => {
    const onHandled = vi.fn();
    const onCard = vi.fn();
    view({ onHandled, onCard });
    fireEvent.click(button(c.handled));
    fireEvent.click(button(c.card));
    expect(onHandled).toHaveBeenCalled();
    expect(onCard).toHaveBeenCalledWith(thread.person.students[0]!.studentId);
    expect(screen.getByRole('link', { name: c.call }).getAttribute('href')).toBe(
      'tel:+998901112233',
    );
    cleanup();
    view({ thread: { ...thread, waiting: false, person: { ...thread.person, phone: null } } });
    expect(screen.queryByRole('button', { name: c.handled })).toBeNull();
    expect(screen.queryByRole('link', { name: c.call })).toBeNull();
    expect(screen.queryByRole('button', { name: c.card })).toBeNull();
  });

  it('farzandi bir nechta — qaysi biri soʻraladi', () => {
    const onCard = vi.fn();
    const students = [...thread.person.students, { studentId: 'b2', name: 'Karimova Malika' }];
    view({ onCard, thread: { ...thread, person: { ...thread.person, students } } });
    fireEvent.click(button(c.card));
    fireEvent.click(button('Karimova Malika'));
    expect(onCard).toHaveBeenCalledWith('b2');
  });

  it('yozish: boʻsh boʻlsa tugma oʻchiq; botga ulanmaganda maydon oʻrnida izoh', () => {
    const send = vi.fn(() => Promise.resolve());
    view({ draft: draftOf({ text: 'Salom', send }) });
    fireEvent.click(button(c.thread.send));
    expect(send).toHaveBeenCalled();
    cleanup();
    view();
    expect(button(c.thread.send).hasAttribute('disabled')).toBe(true);
    cleanup();
    view({ thread: { ...thread, person: { ...thread.person, reachable: false } } });
    expect(screen.getByText(c.thread.cannotWrite)).toBeTruthy();
    expect(screen.queryByRole('textbox')).toBeNull();
  });
});

describe('MG-12 / M-STU-05 Oʻz yozishmam (T-562)', () => {
  const base = { today: TODAY, draft: draftOf(), viewOnly: false };

  it('ota-onada «Markaz», oʻquvchida «Ustoz»; qisqa bot xabari oʻrtada; koʻrish rejimida yozilmaydi', () => {
    wrap(<MyChatView {...base} chat={myChat} role="guardian" />);
    expect(screen.getByRole('heading', { name: c.mine.center })).toBeTruthy();
    expect(screen.getByText(/^Bekzod bugun darsga keldi · /).className).toContain('u-sys');
    cleanup();
    wrap(<MyChatView {...base} chat={{ items: [] }} role="student" />);
    expect(screen.getByRole('heading', { name: c.mine.teacher })).toBeTruthy();
    expect(screen.getByText(c.mine.emptyStudent)).toBeTruthy();
    cleanup();
    wrap(<MyChatView {...base} chat={myChat} role="guardian" viewOnly />);
    expect(screen.getByText(c.mine.viewOnly)).toBeTruthy();
    expect(screen.queryByRole('textbox')).toBeNull();
  });
});

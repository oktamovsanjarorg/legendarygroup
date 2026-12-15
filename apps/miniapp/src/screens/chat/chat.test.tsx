import { miniappMessages as t } from '@lg/i18n';
import { TelegramProvider } from '@lg/ui-tg';
import { createFakeWebApp } from '@lg/ui-tg/testing';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { Megaphone } from 'lucide-react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { thread, threadRows } from './chat-mock.js';
import { ChatThreadView, subtitle } from './thread.js';
import { ChatThreadsView } from './threads.js';
import { dayLabel, initials, listTime } from './tg.js';

afterEach(cleanup);
const c = t.chat;
const wrap = (ui: ReactNode) =>
  render(<TelegramProvider webApp={createFakeWebApp()}>{ui}</TelegramProvider>);
const noop = () => undefined;
const TODAY = '2026-12-12';

describe('Xabarlar — Telegram kabi vaqt va avatar (ADR 0012)', () => {
  it('bosh harflar, roʻyxat vaqti: bugun — soat, hafta ichida — kun nomi, eskisi — sana', () => {
    expect(initials('rustamov anvar')).toBe('RA');
    expect(initials(' ')).toBe('?');
    expect(listTime('2026-12-12T05:10:00Z', TODAY)).toBe('10:10');
    expect(listTime('2026-12-10T05:00:00Z', TODAY)).toBe('Pay');
    expect(listTime('2026-11-20T05:00:00Z', TODAY)).toBe('20.11.26');
  });

  it('kun ajratgichi: Bugun, Kecha, sana (boshqa yil — yili bilan)', () => {
    expect(dayLabel('2026-12-12T05:00:00Z', TODAY)).toBe(c.today);
    expect(dayLabel('2026-12-11T05:00:00Z', TODAY)).toBe(c.yesterday);
    expect(dayLabel('2026-12-01T05:00:00Z', TODAY)).toBe('1-dekabr');
    expect(dayLabel('2025-12-01T05:00:00Z', TODAY)).toBe('1-dekabr 2025');
  });
});

describe('MS-37 Xabarlar roʻyxati', () => {
  const view = (over: Partial<Parameters<typeof ChatThreadsView>[0]> = {}) =>
    wrap(
      <ChatThreadsView
        items={threadRows}
        filter="all"
        q=""
        today={TODAY}
        onFilter={noop}
        onQ={noop}
        onOpen={noop}
        onNew={noop}
        {...over}
      />,
    );

  it('qatorda farzand, «Siz:», kutayotganlar soni va muammo; bosilsa — suhbat', () => {
    const onOpen = vi.fn();
    view({ onOpen });
    expect(screen.getByText('👨‍👩‍👦 Ali Rustamov')).toBeTruthy();
    expect(screen.getByText(c.you.trim())).toBeTruthy();
    expect(screen.getByLabelText(c.waitingBadge).textContent).toBe('2');
    expect(screen.getByLabelText(c.problemBadge)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Rustamov Anvar/ }));
    expect(onOpen).toHaveBeenCalledWith(threadRows[0]);
  });

  it('yuqorida Eʼlonlar va Yetib bormagan (menyudan koʻchgan); havolasiz — yoʻq', () => {
    const onOpen = vi.fn();
    view({ links: [{ key: 'announcements', label: 'Eʼlonlar', icon: Megaphone, onOpen }] });
    fireEvent.click(screen.getByRole('button', { name: 'Eʼlonlar' }));
    expect(onOpen).toHaveBeenCalled();
    cleanup();
    view();
    expect(screen.queryByRole('navigation', { name: c.sections })).toBeNull();
  });

  it('filtr tablari, «Yangi xabar», boʻsh holat filtrga mos; ochiq suhbat belgilanadi', () => {
    const onFilter = vi.fn();
    const onNew = vi.fn();
    view({ items: [], filter: 'waiting', onFilter, onNew });
    expect(screen.getByText(c.empty.waiting)).toBeTruthy();
    fireEvent.click(screen.getByRole('tab', { name: c.filters.problems }));
    expect(onFilter).toHaveBeenCalledWith('problems');
    fireEvent.click(screen.getByRole('button', { name: c.newChat }));
    expect(onNew).toHaveBeenCalled();
    cleanup();
    view({ active: threadRows[1]?.userId });
    expect(screen.getByRole('button', { name: /Malika/ }).getAttribute('aria-current')).toBe(
      'true',
    );
  });
});

describe('MS-37 birlashgan qidiruv: suhbatlar + odamlar', () => {
  const person = {
    userId: '01900000-0000-7000-8000-0000000000c1',
    name: 'Karimova Dilfuza',
    role: 'guardian' as const,
    about: 'Sardor Karimov',
  };
  const view = (over: Partial<Parameters<typeof ChatThreadsView>[0]> = {}) =>
    wrap(
      <ChatThreadsView
        items={threadRows}
        filter="all"
        q="ka"
        today={TODAY}
        onFilter={noop}
        onQ={noop}
        onOpen={noop}
        onNew={noop}
        {...over}
      />,
    );

  it('suhbati yoʻq odam suhbatlar tagida «Yangi suhbat» ostida; bosilsa — onOpenPerson', () => {
    const onOpenPerson = vi.fn();
    view({ people: [person], onOpenPerson });
    expect(screen.getByText(c.peopleHeading)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Karimova Dilfuza/ }));
    expect(onOpenPerson).toHaveBeenCalledWith(person);
  });

  it('suhbat yoʻq, lekin odam topilsa — «boʻsh» yozuvi chiqmaydi; odam yoʻq boʻlsa chiqadi', () => {
    view({ items: [], people: [person] });
    expect(screen.queryByText(c.empty.all)).toBeNull();
    cleanup();
    view({ items: [], people: [] });
    expect(screen.getByText(c.empty.all)).toBeTruthy();
  });
});

describe('MS-38 Suhbat', () => {
  const view = (over: Partial<Parameters<typeof ChatThreadView>[0]> = {}) =>
    wrap(
      <ChatThreadView
        thread={thread}
        text=""
        busy={false}
        today={TODAY}
        onText={noop}
        onSend={noop}
        onHandled={noop}
        {...over}
      />,
    );

  it('sarlavha: ota-ona · farzandlari; bot xabari, kun ajratgichi, media', () => {
    view();
    expect(subtitle(thread.person)).toBe('ota-ona · Ali Rustamov');
    expect(screen.getAllByText(c.bot).length).toBeGreaterThan(0);
    expect(screen.getByText(c.yesterday)).toBeTruthy();
    expect(screen.getByText(c.openMedia.replace('{kind}', c.media.voice))).toBeTruthy();
  });

  it('yuborish: boʻsh matnda oʻchiq; matn boʻlsa — tugma va (kompyuterda) Enter', () => {
    const onSend = vi.fn();
    view({ text: 'Salom', onSend, enterSends: true });
    fireEvent.click(screen.getByRole('button', { name: c.send }));
    fireEvent.keyDown(screen.getByLabelText(c.placeholder), { key: 'Enter' });
    expect(onSend).toHaveBeenCalledTimes(2);
    cleanup();
    view();
    expect(screen.getByRole('button', { name: c.send }).hasAttribute('disabled')).toBe(true);
  });

  it('«Javob shart emas» va qoʻngʻiroq; botga kirmagan — yozish oʻrniga ogohlantirish', () => {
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
    expect(screen.queryByLabelText(c.placeholder)).toBeNull();
  });
});

import type { ChatThread } from '@lg/contracts';
import { miniappMessages } from '@lg/i18n';
import { TextArea, useMainButton } from '@lg/ui-tg';
import { Check, Phone, UserRound } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { Avatar, Timeline } from './kit.js';

const c = miniappMessages.chat;

interface Props {
  thread: ChatThread;
  text: string;
  busy: boolean;
  today: string;
  yesterday: string;
  onText: (v: string) => void;
  onSend: () => void;
  onHandled: () => void;
  onCard?: () => void;
}

function subtitle(p: ChatThread['person']): string {
  const role = c.roles[p.role];
  return p.about ? `${role} · ${p.about}` : role;
}

const iconButton =
  'flex size-11 items-center justify-center rounded-full text-text-muted active:bg-surface-alt';

/** MS-38 Suhbat: yozishma + bot xabarlari, javob — MainButton «Yuborish» (ADR 0012). */
export function ChatThreadView(p: Props) {
  const { person, items } = p.thread;
  const end = useRef<HTMLDivElement>(null);
  useMainButton({
    text: c.send,
    visible: person.reachable && p.text.trim() !== '',
    loading: p.busy,
    onClick: p.onSend,
  });
  // Jingalak qavs: scrollIntoView Promise qaytarsa React uni tozalovchi deb chaqirmasin.
  useEffect(() => {
    end.current?.scrollIntoView?.({ block: 'end' });
  }, [items.length]);
  return (
    <main className="flex flex-col gap-3 p-2 pt-3 pb-6">
      <header className="flex items-center gap-3 px-1">
        <Avatar id={person.userId} name={person.name} size={44} />
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-lg font-semibold text-text">{person.name}</h1>
          <p className="truncate text-sm text-text-muted">{subtitle(person)}</p>
        </div>
        {p.thread.waiting && (
          <button type="button" onClick={p.onHandled} className={iconButton} title={c.handled}>
            <Check className="size-5" aria-label={c.handled} />
          </button>
        )}
        {person.phone && (
          <a href={`tel:${person.phone}`} className={iconButton} title={c.call}>
            <Phone className="size-5" aria-label={c.call} />
          </a>
        )}
        {p.onCard && (
          <button type="button" onClick={p.onCard} className={iconButton} title={c.card}>
            <UserRound className="size-5" aria-label={c.card} />
          </button>
        )}
      </header>
      {items.length === 0 ? (
        <p className="p-6 text-center text-sm text-text-muted">{c.threadEmpty}</p>
      ) : (
        <Timeline items={items} mineSide="out" today={p.today} yesterday={p.yesterday} />
      )}
      <div ref={end} />
      {person.reachable ? (
        <TextArea
          label={c.message}
          placeholder={c.placeholder}
          rows={Math.min(6, Math.max(2, p.text.split('\n').length))}
          value={p.text}
          maxLength={3000}
          onChange={(e) => p.onText(e.target.value)}
        />
      ) : (
        <p className="rounded-xl bg-surface-alt px-4 py-3 text-center text-sm text-text-muted">
          {c.unreachable}
        </p>
      )}
    </main>
  );
}

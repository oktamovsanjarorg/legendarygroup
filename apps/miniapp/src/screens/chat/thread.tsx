import type { ChatThread } from '@lg/contracts';
import { miniappMessages } from '@lg/i18n';
import { Check, Phone, UserRound } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { Composer } from './composer.js';
import { TgMessages } from './messages.js';
import { FULL_HEIGHT, TgAvatar, WALLPAPER } from './tg.js';

const c = miniappMessages.chat;

interface Props {
  thread: ChatThread;
  text: string;
  busy: boolean;
  today: string;
  enterSends?: boolean;
  onText: (v: string) => void;
  onSend: () => void;
  onHandled: () => void;
  onCard?: () => void;
}

export function subtitle(p: ChatThread['person']): string {
  if (p.role === 'guardian')
    return `${c.roles.guardian} · ${p.students.map((s) => s.name).join(', ') || c.noChild}`;
  return p.about ? `${c.roles.student} · ${p.about}` : c.roles.student;
}

const iconBtn =
  'grid size-10 place-items-center rounded-full text-text-muted active:bg-surface-alt';

function Header(p: Props) {
  const { person } = p.thread;
  return (
    <header className="flex h-14 shrink-0 items-center gap-3 border-b border-border bg-bg px-2 desk:px-4">
      <TgAvatar id={person.userId} name={person.name} size={40} />
      <div className="min-w-0 flex-1">
        <h1 className="truncate leading-tight font-semibold">{person.name}</h1>
        <p className="truncate text-[13px] text-text-muted">{subtitle(person)}</p>
      </div>
      {p.thread.waiting && (
        <button
          type="button"
          onClick={p.onHandled}
          title={c.handled}
          aria-label={c.handled}
          className="flex h-9 items-center gap-1 rounded-full px-3 text-sm font-semibold text-text-muted active:bg-surface-alt"
        >
          <Check size={16} aria-hidden />{' '}
          <span aria-hidden className="hidden desk:inline">
            {c.handled}
          </span>
        </button>
      )}
      {person.phone && (
        <a
          href={`tel:${person.phone}`}
          title={person.phone}
          aria-label={c.call}
          className={iconBtn}
        >
          <Phone size={19} aria-hidden />
        </a>
      )}
      {p.onCard && (
        <button
          type="button"
          onClick={p.onCard}
          title={c.card}
          aria-label={c.card}
          className={iconBtn}
        >
          <UserRound size={19} aria-hidden />
        </button>
      )}
    </header>
  );
}

/** MS-38 Suhbat — Telegram kabi (Sherzod loyihasidagi TgChatView). Xodim yozgani bot orqali egasiga boradi. */
export function ChatThreadView(p: Props) {
  const { person, items } = p.thread;
  const end = useRef<HTMLDivElement>(null);
  // Jingalak qavs: scrollIntoView Promise qaytarsa React uni tozalovchi deb chaqirmasin.
  useEffect(() => {
    end.current?.scrollIntoView?.({ block: 'end' });
  }, [items.length, person.userId]);
  return (
    <div className={`${FULL_HEIGHT} text-text`}>
      <Header {...p} />
      <div className="min-h-0 flex-1 overflow-y-auto" style={WALLPAPER}>
        {items.length === 0 && (
          <p className="p-6 text-center text-sm text-[#5b6b54]">{c.threadEmpty}</p>
        )}
        <TgMessages items={items} today={p.today} />
        <div ref={end} />
      </div>
      {person.reachable ? (
        <Composer
          text={p.text}
          busy={p.busy}
          onText={p.onText}
          onSend={p.onSend}
          enterSends={p.enterSends}
        />
      ) : (
        <p className="shrink-0 border-t border-border bg-bg px-4 py-3 text-center text-sm text-text-muted">
          {c.unreachable}
        </p>
      )}
    </div>
  );
}

/** Keng ekranda suhbat tanlanmaganda — Telegram foni ustida koʻrsatma. */
export function ChatPick() {
  return (
    <div className="grid h-full place-items-center" style={WALLPAPER}>
      <span className="rounded-full bg-black/25 px-4 py-1.5 text-sm text-white">💬 {c.pick}</span>
    </div>
  );
}

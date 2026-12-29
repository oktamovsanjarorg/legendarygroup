import type { ChatListFilter, ChatPerson, ChatThreadRow } from '@lg/contracts';
import { miniappMessages } from '@lg/i18n';
import { type LucideIcon, PenSquare, Search, X } from 'lucide-react';
import { FULL_HEIGHT, listTime, TgAvatar } from './tg.js';

const c = miniappMessages.chat;
const FILTERS: readonly ChatListFilter[] = ['all', 'waiting', 'problems'];

export const aboutLine = (x: Pick<ChatThreadRow, 'role' | 'about'>): string | null =>
  x.about ? (x.role === 'guardian' ? `👨‍👩‍👦 ${x.about}` : `🎓 ${x.about}`) : null;

function Badges({ x, on }: { x: ChatThreadRow; on: boolean }) {
  return (
    <span className="flex shrink-0 items-center gap-1">
      {x.problem && (
        <span
          aria-label={c.problemBadge}
          className="grid size-5 place-items-center rounded-full bg-red-500 text-[11px] font-bold text-white"
        >
          !
        </span>
      )}
      {x.unread > 0 && (
        <span
          aria-label={c.waitingBadge}
          className={`grid h-5 min-w-5 place-items-center rounded-full px-1.5 text-[11px] font-bold ${on ? 'bg-white text-primary' : 'bg-primary text-primary-text'}`}
        >
          {x.unread}
        </span>
      )}
    </span>
  );
}

function Row({
  x,
  on,
  today,
  onOpen,
}: {
  x: ChatThreadRow;
  on: boolean;
  today: string;
  onOpen: () => void;
}) {
  const about = aboutLine(x);
  const muted = on ? 'text-white/80' : 'text-text-muted';
  return (
    <li>
      <button
        type="button"
        onClick={onOpen}
        aria-current={on || undefined}
        className={`flex w-full items-center gap-3 px-3 py-2 text-left ${on ? 'bg-primary text-white' : 'active:bg-surface-alt'}`}
      >
        <TgAvatar id={x.userId} name={x.name} size={50} />
        <span className="min-w-0 flex-1 border-b border-border/60 py-1">
          <span className="flex items-baseline justify-between gap-2">
            <span className="truncate font-semibold">{x.name}</span>
            <span className={`shrink-0 text-xs ${muted}`}>{listTime(x.lastAt, today)}</span>
          </span>
          <span className="mt-0.5 flex items-center justify-between gap-2">
            <span className={`truncate text-sm ${muted}`}>
              {x.lastDirection === 'out' && !x.lastText.startsWith('🤖') && (
                <span className={on ? '' : 'text-primary'}>{c.you}</span>
              )}
              {x.lastText}
            </span>
            <Badges x={x} on={on} />
          </span>
          {about && <span className={`block truncate text-[11px] ${muted}`}>{about}</span>}
        </span>
      </button>
    </li>
  );
}

function PersonRow({ x, onOpen }: { x: ChatPerson; onOpen: () => void }) {
  const about = aboutLine(x);
  return (
    <li>
      <button
        type="button"
        onClick={onOpen}
        className="flex w-full items-center gap-3 px-3 py-2 text-left active:bg-surface-alt"
      >
        <TgAvatar id={x.userId} name={x.name} size={50} />
        <span className="min-w-0 flex-1 border-b border-border/60 py-1">
          <span className="flex items-baseline justify-between gap-2">
            <span className="truncate font-semibold">{x.name}</span>
            <span className="shrink-0 rounded-full bg-surface-alt px-2 py-0.5 text-[11px] font-semibold text-text-muted">
              {c.badges[x.role]}
            </span>
          </span>
          {about && <span className="block truncate text-xs text-text-muted">{about}</span>}
        </span>
      </button>
    </li>
  );
}

interface Props {
  items: readonly ChatThreadRow[] | undefined;
  filter: ChatListFilter;
  q: string;
  today: string;
  /** Keng ekranda ochiq suhbat — qator belgilanadi. */
  active?: string;
  onFilter: (f: ChatListFilter) => void;
  onQ: (q: string) => void;
  onOpen: (x: ChatThreadRow) => void;
  /** Qidiruvda topilgan, hali suhbati yoʻq odamlar (suhbatlar bilan bitta roʻyxatda). */
  people?: readonly ChatPerson[];
  onOpenPerson?: (x: ChatPerson) => void;
  onNew: () => void;
  /** Xabarlar ichidagi boʻlimlar (Eʼlonlar, Yetib bormagan) — menyudan shu yerga koʻchgan. */
  links?: readonly ChatLink[];
}

export interface ChatLink {
  key: string;
  label: string;
  icon: LucideIcon;
  /** Asosiy amal (bo'yalgan tugma), masalan «Hammaga yuborish». */
  primary?: boolean;
  onOpen: () => void;
}

function Links({ links }: { links: readonly ChatLink[] }) {
  return (
    <nav aria-label={c.sections} className="flex gap-2 overflow-x-auto px-3 pb-2">
      {links.map(({ key, label, icon: Icon, primary, onOpen }) => (
        <button
          key={key}
          type="button"
          onClick={onOpen}
          className={`flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-medium active:opacity-70 ${
            primary ? 'bg-primary text-primary-text' : 'bg-surface-alt text-text'
          }`}
        >
          <Icon size={16} className={primary ? undefined : 'text-text-muted'} aria-hidden />
          {label}
        </button>
      ))}
    </nav>
  );
}

function SearchRow(p: Props) {
  return (
    <div className="flex items-center gap-2 px-3 pt-3 pb-2">
      <label className="flex h-10 flex-1 items-center gap-2 rounded-full bg-surface-alt px-3.5 text-text-muted">
        <Search size={17} aria-hidden />
        <input
          value={p.q}
          onChange={(e) => p.onQ(e.target.value)}
          placeholder={c.search}
          aria-label={c.search}
          className="min-w-0 flex-1 bg-transparent text-base text-text outline-none"
        />
        {p.q && (
          <button type="button" aria-label={c.clear} onClick={() => p.onQ('')}>
            <X size={16} aria-hidden />
          </button>
        )}
      </label>
      <button
        type="button"
        onClick={p.onNew}
        aria-label={c.newChat}
        title={c.newChat}
        className="grid size-10 place-items-center rounded-full text-primary active:bg-surface-alt"
      >
        <PenSquare size={20} aria-hidden />
      </button>
    </div>
  );
}

/** MS-37 Xabarlar: suhbatlar roʻyxati — Telegram kabi (Sherzod loyihasidagi TgChatList). */
export function ChatThreadsView(p: Props) {
  return (
    <div className={`${FULL_HEIGHT} bg-bg text-text`}>
      <h1 className="px-4.5 pt-3 text-2xl font-bold desk:hidden">{c.title}</h1>
      <SearchRow {...p} />
      {p.links && p.links.length > 0 && <Links links={p.links} />}
      <div role="tablist" className="flex gap-1 overflow-x-auto border-b border-border px-3">
        {FILTERS.map((k) => (
          <button
            key={k}
            type="button"
            role="tab"
            aria-selected={p.filter === k}
            onClick={() => p.onFilter(k)}
            className={`shrink-0 border-b-2 px-2.5 pt-1 pb-2 text-sm font-semibold ${p.filter === k ? 'border-primary text-primary' : 'border-transparent text-text-muted'}`}
          >
            {c.filters[k]}
          </button>
        ))}
      </div>
      <ul className="min-h-0 flex-1 overflow-y-auto">
        {!p.items && <li className="p-6 text-center text-sm text-text-muted">{c.loading}</li>}
        {p.items?.length === 0 && !p.people?.length && (
          <li className="p-6 text-center text-sm text-text-muted">{c.empty[p.filter]}</li>
        )}
        {p.items?.map((x) => (
          <Row
            key={x.userId}
            x={x}
            on={x.userId === p.active}
            today={p.today}
            onOpen={() => p.onOpen(x)}
          />
        ))}
        {p.people && p.people.length > 0 && (
          <>
            <li className="px-3 pt-3 pb-1 text-xs font-semibold text-text-muted uppercase">
              {c.peopleHeading}
            </li>
            {p.people.map((x) => (
              <PersonRow key={x.userId} x={x} onOpen={() => p.onOpenPerson?.(x)} />
            ))}
          </>
        )}
      </ul>
    </div>
  );
}

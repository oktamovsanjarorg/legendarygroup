import type { ChatListFilter, ChatThreadRow } from '@lg/contracts';
import { miniappMessages } from '@lg/i18n';
import { EmptyState, SearchField, Segmented } from '@lg/ui-tg';
import { PenSquare } from 'lucide-react';
import { Avatar, listTime } from './kit.js';

const c = miniappMessages.chat;

export const aboutLine = (x: Pick<ChatThreadRow, 'role' | 'about'>): string | null =>
  x.about ? (x.role === 'guardian' ? `👨‍👩‍👧 ${x.about}` : `🎓 ${x.about}`) : null;

function Row({ x, today, onOpen }: { x: ChatThreadRow; today: string; onOpen: () => void }) {
  const about = aboutLine(x);
  return (
    <li>
      <button
        type="button"
        onClick={onOpen}
        className="flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left active:bg-surface-alt"
      >
        <Avatar id={x.userId} name={x.name} />
        <span className="flex min-w-0 flex-1 flex-col border-b border-border/60 pb-2">
          <span className="flex items-baseline justify-between gap-2">
            <span className="truncate font-semibold text-text">{x.name}</span>
            <span className="shrink-0 text-xs text-text-muted">{listTime(x.lastAt, today)}</span>
          </span>
          <span className="flex items-center justify-between gap-2">
            <span className="truncate text-sm text-text-muted">
              {x.lastDirection === 'out' && <span className="text-primary">{c.you}</span>}
              {x.lastText}
            </span>
            <span className="flex shrink-0 items-center gap-1">
              {x.problem && (
                <span
                  title={c.problemBadge}
                  aria-label={c.problemBadge}
                  className="flex size-5 items-center justify-center rounded-full bg-danger text-[11px] font-bold text-white"
                >
                  !
                </span>
              )}
              {x.waiting && (
                <span
                  title={c.waitingBadge}
                  aria-label={c.waitingBadge}
                  className="size-3 rounded-full bg-primary"
                />
              )}
            </span>
          </span>
          {about && <span className="truncate text-[11px] text-text-muted">{about}</span>}
        </span>
      </button>
    </li>
  );
}

interface Props {
  items: readonly ChatThreadRow[];
  filter: ChatListFilter;
  q: string;
  today: string;
  onFilter: (f: ChatListFilter) => void;
  onQ: (q: string) => void;
  onOpen: (x: ChatThreadRow) => void;
  onNew: () => void;
}

/** MS-37 Xabarlar: Telegram'dagidek suhbatlar roʻyxati (ADR 0012). */
export function ChatThreadsView(p: Props) {
  return (
    <main className="flex flex-col gap-3 p-2 pt-3 pb-6">
      <header className="flex items-center justify-between px-2">
        <h1 className="text-2xl font-bold text-text">{c.title}</h1>
        <button
          type="button"
          onClick={p.onNew}
          aria-label={c.newChat}
          title={c.newChat}
          className="flex size-11 items-center justify-center rounded-full text-primary active:bg-surface-alt"
        >
          <PenSquare className="size-5" aria-hidden />
        </button>
      </header>
      <SearchField
        value={p.q}
        placeholder={c.searchPlaceholder}
        clearLabel={c.clear}
        onChange={p.onQ}
      />
      <Segmented<ChatListFilter>
        label={c.filterLabel}
        value={p.filter}
        options={[
          { value: 'all', label: c.filters.all },
          { value: 'waiting', label: c.filters.waiting },
          { value: 'problems', label: c.filters.problems },
        ]}
        onChange={p.onFilter}
      />
      {p.items.length === 0 ? (
        <EmptyState title={c.empty[p.filter]} hint={p.filter === 'all' ? c.emptyHint : undefined} />
      ) : (
        <ul className="flex flex-col">
          {p.items.map((x) => (
            <Row key={x.userId} x={x} today={p.today} onOpen={() => p.onOpen(x)} />
          ))}
        </ul>
      )}
    </main>
  );
}

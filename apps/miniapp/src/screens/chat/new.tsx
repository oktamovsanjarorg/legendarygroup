import type { ChatPerson } from '@lg/contracts';
import { miniappMessages } from '@lg/i18n';
import { EmptyState, LoadingState, SearchField } from '@lg/ui-tg';
import { Avatar } from './kit.js';
import { aboutLine } from './threads.js';

const c = miniappMessages.chat;

interface Props {
  q: string;
  people: readonly ChatPerson[] | undefined;
  loading: boolean;
  onQ: (q: string) => void;
  onPick: (p: ChatPerson) => void;
}

/** MS-37 «Yangi xabar»: ota-ona yoki oʻquvchini topib, suhbatni ochish. */
export function ChatNewView(p: Props) {
  const short = p.q.trim().length < 2;
  return (
    <main className="flex flex-col gap-3 p-2 pt-3 pb-6">
      <h1 className="px-2 text-2xl font-bold text-text">{c.newTitle}</h1>
      <SearchField
        value={p.q}
        placeholder={c.searchPlaceholder}
        clearLabel={c.clear}
        onChange={p.onQ}
      />
      {short ? (
        <p className="px-2 text-sm text-text-muted">{c.newHint}</p>
      ) : p.loading ? (
        <LoadingState rows={3} />
      ) : !p.people?.length ? (
        <EmptyState title={c.newEmpty} />
      ) : (
        <ul className="flex flex-col">
          {p.people.map((x) => (
            <li key={x.userId}>
              <button
                type="button"
                onClick={() => p.onPick(x)}
                className="flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left active:bg-surface-alt"
              >
                <Avatar id={x.userId} name={x.name} size={40} />
                <span className="flex min-w-0 flex-col">
                  <span className="truncate font-semibold text-text">{x.name}</span>
                  <span className="truncate text-sm text-text-muted">
                    {aboutLine(x) ?? c.roles[x.role]}
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}

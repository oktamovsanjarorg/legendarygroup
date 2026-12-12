import type { ChatPerson } from '@lg/contracts';
import { miniappMessages } from '@lg/i18n';
import { LoadingState, SearchField } from '@lg/ui-tg';

const c = miniappMessages.chat;

interface Props {
  q: string;
  people: readonly ChatPerson[] | undefined;
  loading: boolean;
  onQ: (q: string) => void;
  onPick: (p: ChatPerson) => void;
}

const sub = (x: ChatPerson): string | null =>
  x.about ? (x.role === 'guardian' ? c.childOf.replace('{about}', x.about) : x.about) : null;

/** «Yangi xabar»: botga kirgan istalgan ota-ona yoki oʻquvchini topib, yozishmasini ochish. */
export function ChatNewView(p: Props) {
  const short = p.q.trim().length < 2;
  return (
    <main className="flex flex-col gap-3 p-3">
      <h1 className="text-lg font-semibold text-text">{c.newChat}</h1>
      <SearchField value={p.q} placeholder={c.newSearch} clearLabel={c.clear} onChange={p.onQ} />
      <div className="min-h-[200px]">
        {short && <p className="px-1 text-sm text-text-muted">{c.newHint}</p>}
        {!short && p.loading && <LoadingState rows={2} />}
        {!short && !p.loading && p.people?.length === 0 && (
          <p className="px-1 text-sm text-text-muted">{c.newEmpty}</p>
        )}
        <ul className="space-y-1">
          {!short &&
            p.people?.map((x) => (
              <li key={x.userId}>
                <button
                  type="button"
                  onClick={() => p.onPick(x)}
                  className="w-full rounded-xl px-3 py-2.5 text-left active:bg-surface-alt"
                >
                  <span className="flex items-center gap-2 font-semibold text-text">
                    {x.name}
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${x.role === 'guardian' ? 'bg-primary/10 text-primary' : 'bg-surface-alt text-text-muted'}`}
                    >
                      {c.badges[x.role]}
                    </span>
                  </span>
                  {sub(x) && (
                    <span className="block truncate text-xs text-text-muted">{sub(x)}</span>
                  )}
                </button>
              </li>
            ))}
        </ul>
      </div>
    </main>
  );
}

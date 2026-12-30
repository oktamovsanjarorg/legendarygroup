import type { ChatInboxRow } from '@lg/contracts';
import { miniappMessages } from '@lg/i18n';
import { type GroupName, PersonLine } from './chat-rows.js';
import { byName, personKey, searchInbox } from './inbox-model.js';
import { Note, rowKeys, SearchBar, Sheet } from './kit/index.js';
import type { SearchState } from './inbox.js';

const c = miniappMessages.chat;

/** «Yangi chat» (qalamcha): botga kirgan har bir odam va ulanmagan oʻquvchilar, qidiruv bilan. */
export function NewChatSheet({
  people,
  groupName,
  search,
  onOpen,
  onClose,
}: {
  people: readonly ChatInboxRow[];
  groupName: GroupName;
  search: SearchState;
  onOpen: (x: ChatInboxRow) => void;
  onClose: () => void;
}) {
  const { query, found, loading } = search;
  const shown = query.trim()
    ? searchInbox(people, query, groupName, found)
    : [...people].sort(byName);
  return (
    <Sheet title={c.newChat} onClose={onClose} closeLabel={c.inbox.cancelSelect}>
      <div className="msg-new" onKeyDown={rowKeys}>
        <SearchBar
          query={query}
          onQuery={search.onQuery}
          placeholder={c.inbox.search}
          label={c.inbox.searchLabel}
        />
        <div className="msg-new-list" data-testid="new-chat-list">
          {shown.length === 0 && !loading ? <Note>{c.newChatEmpty}</Note> : null}
          {shown.map((x) => (
            <PersonLine
              key={personKey(x)}
              x={x}
              groupName={groupName}
              onOpen={() => {
                onClose();
                onOpen(x);
              }}
            />
          ))}
        </div>
      </div>
    </Sheet>
  );
}

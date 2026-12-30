import type { ChatInbox, ChatInboxRow } from '@lg/contracts';
import { miniappMessages } from '@lg/i18n';
import { useMemo, useState } from 'react';
import {
  AnnounceLine,
  ChatRows,
  type GroupName,
  type PinnedAnnouncements,
  type UndeliveredLink,
  UndeliveredLinks,
} from './chat-rows.js';
import { FilterSheet, filterLabel } from './filter-sheet.js';
import {
  EMPTY_FILTER,
  filterInbox,
  type Folder,
  type InboxFilter,
  isFiltered,
  searchInbox,
} from './inbox-model.js';
import { EmptyState, Icon, IconButton, rowKeys, SearchBar, Strip } from './kit/index.js';
import './messages.css';
import './desk.css';
import { NewChatSheet } from './new-chat-sheet.js';
import type { SendMany } from './send-sheet.js';
import { type Selection, useSelection } from './use-selection.js';

const c = miniappMessages.chat;

export interface SearchState {
  query: string;
  onQuery: (q: string) => void;
  /** Server topganlari (telefon raqami boʻyicha). */
  found: ReadonlySet<string>;
  loading: boolean;
}

export interface InboxProps {
  data: ChatInbox;
  today: string;
  filter: InboxFilter;
  onFilter: (f: InboxFilter) => void;
  search: SearchState;
  /** Eʼlon yozish ruxsati borlarga. */
  announcements: PinnedAnnouncements | null;
  links: readonly UndeliveredLink[];
  /** Kompyuterda oʻngda ochiq suhbat. */
  opened?: string | undefined;
  onOpen: (x: ChatInboxRow) => void;
  sendMany: SendMany;
}

export const InboxHead = ({ onNew }: { onNew?: () => void }) => (
  <div className="u-head">
    <div className="u-head-g">
      <h1>{c.title}</h1>
    </div>
    {onNew ? (
      <span className="msg-pen">
        <IconButton icon="pen" label={c.newChat} onClick={onNew} />
      </span>
    ) : null}
  </div>
);

/** MS-37: Telegram'dagidek chat roʻyxati — botga kirgan har bir odam (Ustoz platformasi bilan bir xil). */
export function InboxView(p: InboxProps) {
  const { data, filter, search } = p;
  const names = useMemo(() => new Map(data.groups.map((g) => [g.id, g.name])), [data.groups]);
  const groupName = (id: string) => names.get(id);
  const [sheet, setSheet] = useState<'filter' | 'new' | null>(null);
  const pick = useSelection(data.items, p.sendMany);
  // «Yangi chat» oynasining qidiruvi ostidagi roʻyxatga taʼsir qilmaydi.
  const query = sheet === 'new' ? '' : search.query;
  const show = (next: 'filter' | 'new' | null) => {
    if (next === 'new' || sheet === 'new') search.onQuery('');
    setSheet(next);
  };
  const close = () => show(null);
  const view = { ...p, search: { ...search, query }, searching: query.trim() !== '' };
  const linked = data.items.filter((x) => x.userId !== null);
  const shown = view.searching
    ? searchInbox(linked, query, groupName, search.found)
    : filterInbox(data.items, filter);
  return (
    <section className="msg-fon msg-list" data-testid="screen-chat" onKeyDown={rowKeys}>
      {pick.selecting ? pick.bar(shown) : <InboxHead onNew={() => show('new')} />}
      <Finder {...view} onOpen={() => show('filter')} />
      <Rows {...view} shown={shown} pick={pick} groupName={groupName} />
      {sheet === 'filter' ? (
        <FilterSheet
          value={filter}
          onChange={p.onFilter}
          groups={data.groups}
          tags={data.tags}
          onClose={close}
          onPickMany={pick.start}
        />
      ) : null}
      {sheet === 'new' ? (
        <NewChatSheet
          people={data.items}
          groupName={groupName}
          search={search}
          onOpen={p.onOpen}
          onClose={close}
        />
      ) : null}
      {pick.extras}
    </section>
  );
}

type View = InboxProps & { searching: boolean };

/** Tepada «Eʼlonlar» (va oʻz papkasida «Yetib bormagan» roʻyxatlari), ostida odamlar. */
function Rows(p: View & { shown: readonly ChatInboxRow[]; pick: Selection; groupName: GroupName }) {
  const { shown, pick, searching, today, filter } = p;
  const top = !searching && !pick.selecting;
  return (
    <div className="msg-rows">
      {top && p.announcements ? <AnnounceLine a={p.announcements} today={today} /> : null}
      {top && filter.folder === 'undelivered' ? <UndeliveredLinks links={p.links} /> : null}
      <ChatRows
        items={shown}
        today={today}
        groupName={p.groupName}
        pick={pick}
        opened={p.opened}
        onOpen={p.onOpen}
      />
      {shown.length === 0 && !(searching && p.search.loading) ? (
        <Nothing any={p.data.items.length > 0} searching={searching} folder={filter.folder} />
      ) : null}
    </div>
  );
}

const folderList = (unread: number): { value: Folder; label: string; count?: number }[] => {
  const f = c.folders;
  return [
    { value: 'all', label: f.all },
    { value: 'unread', label: f.unread, count: unread },
    { value: 'students', label: f.students },
    { value: 'parents', label: f.parents },
    { value: 'undelivered', label: f.undelivered },
  ];
};

/** Qidiruv (ichida filtr belgisi), tanlangan filtr yorligʻi va papkalar. */
function Finder(p: View & { onOpen: () => void }) {
  const { data, filter, onFilter, search, searching } = p;
  if (data.items.length === 0) return null;
  const label = filterLabel(filter, data.groups);
  const unread = data.items.filter((x) => x.unread > 0).length;
  return (
    <>
      <SearchBar
        query={search.query}
        onQuery={search.onQuery}
        placeholder={c.inbox.search}
        label={c.inbox.searchLabel}
        filterLabel={c.filter.open}
        filterOn={isFiltered(filter)}
        onFilter={p.onOpen}
      />
      {label && !searching ? (
        <button
          type="button"
          className="msg-tag"
          aria-label={`${c.filter.clear}: ${label}`}
          onClick={() => onFilter({ ...EMPTY_FILTER, folder: filter.folder })}
        >
          <span>{label}</span>
          <Icon name="x" />
        </button>
      ) : null}
      {searching ? null : (
        <Strip
          label={c.folders.label}
          options={folderList(unread)}
          selected={filter.folder}
          onSelect={(folder) => onFilter({ ...filter, folder })}
        />
      )}
    </>
  );
}

/** Roʻyxat boʻsh: hech kim yoʻq, filtrga mos kelmadi yoki qidiruv topmadi. */
function Nothing({ any, searching, folder }: { any: boolean; searching: boolean; folder: Folder }) {
  const i = c.inbox;
  if (!any) return <EmptyState title={i.emptyTitle} text={i.emptyText} />;
  if (searching) return <EmptyState title={i.nothing} text={i.searchNothing} />;
  if (folder === 'undelivered')
    return <EmptyState title={c.undelivered.nothing} text={c.undelivered.nothingText} />;
  return <EmptyState title={i.nothing} text={i.nothingText} />;
}

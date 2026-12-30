import type { ChatInboxRow } from '@lg/contracts';
import { spacePhones, miniappMessages as t } from '@lg/i18n';
import { errorText } from '@lg/ui-core';
import { useNavigate, useParams, useRouterState } from '@tanstack/react-router';
import { useLayoutEffect, useState } from 'react';
import {
  useChatActions,
  useChatInbox,
  useChatSearch,
  useChatThread,
  useChatUpload,
  useSendMany,
} from '../data/chat.js';
import { useClock } from '../data/deps.js';
import { useAnnouncements } from '../data/staff-announcements.js';
import { chatLinksFor } from '../data/staff-menu.js';
import type { PinnedAnnouncements, UndeliveredLink } from '../screens/chat/chat-rows.js';
import { InboxHead, InboxView } from '../screens/chat/inbox.js';
import { EMPTY_FILTER, type InboxFilter } from '../screens/chat/inbox-model.js';
import { ChatQuery } from '../screens/chat/state.js';
import { ChatPick, ChatThreadView } from '../screens/chat/thread.js';
import { useDraft } from '../screens/chat/use-draft.js';
import { useMe } from '../session/session.js';

/** Toshkent boʻyicha bugungi kun — roʻyxat vaqti va kun belgilari uchun. */
export const useToday = (): string => useClock().today();

const PREFIX = '/staff/chat/';

/** Suhbatdan qaytganda papka, filtr va roʻyxatning joyi oʻzgarmaydi (shu seansda). */
const kept = { user: '', filter: EMPTY_FILTER, place: 0 };

function useKeptFilter(user: string) {
  if (kept.user !== user) Object.assign(kept, { user, filter: EMPTY_FILTER, place: 0 });
  const [filter, setFilter] = useState<InboxFilter>(kept.filter);
  const change = (next: InboxFilter) => {
    kept.filter = next;
    setFilter(next);
  };
  return [filter, change] as const;
}

/** Telefonda roʻyxat sahifa bilan aylanadi: qaytganda oʻsha joyda turadi. */
function useKeptPlace(ready: boolean) {
  useLayoutEffect(() => {
    if (!ready) return;
    window.scrollTo(0, kept.place);
    const save = () => (kept.place = window.scrollY);
    window.addEventListener('scroll', save, { passive: true });
    return () => window.removeEventListener('scroll', save);
  }, [ready]);
}

/** «Eʼlonlar», «Yetib bormagan» va «Botni bloklaganlar» — ruxsat boʻyicha (rahbarda). */
function useLinks(): { announcements: (() => void) | null; undelivered: UndeliveredLink[] } {
  const navigate = useNavigate();
  const items = chatLinksFor(useMe().permissions);
  const ann = items.find((i) => i.key === 'announcements');
  const undelivered = items.flatMap((i): UndeliveredLink[] =>
    i.key === 'undelivered' || i.key === 'botBlocked'
      ? [{ key: i.key, onOpen: () => void navigate({ to: i.to }) }]
      : [],
  );
  return { announcements: ann ? () => void navigate({ to: ann.to }) : null, undelivered };
}

function usePinned(onOpen: (() => void) | null): PinnedAnnouncements | null {
  const list = useAnnouncements(onOpen !== null);
  if (!onOpen) return null;
  const last = list.data?.find((a) => a.sentAt !== null);
  return {
    onOpen,
    last: last
      ? { text: spacePhones(last.title || last.body), at: last.sentAt ?? last.createdAt }
      : null,
  };
}

/** MS-37 Xabarlar (xodim va ustoz). Keng ekranda ochiq suhbat belgilanadi. */
export function ChatThreadsPage() {
  const navigate = useNavigate();
  const path = useRouterState({ select: (s) => s.location.pathname });
  const [filter, setFilter] = useKeptFilter(useMe().id);
  const [query, setQuery] = useState('');
  const inbox = useChatInbox();
  const search = useChatSearch(query);
  const links = useLinks();
  const announcements = usePinned(links.announcements);
  const sendMany = useSendMany();
  const today = useToday();
  useKeptPlace(inbox.data !== undefined);
  // Botga ulanmagan oʻquvchiga yozib boʻlmaydi — kartasi ochiladi (ulash havolasi oʻsha yerda).
  const open = (x: ChatInboxRow) =>
    x.userId
      ? void navigate({ to: '/staff/chat/$userId', params: { userId: x.userId } })
      : void navigate({ to: '/staff/student/$id', params: { id: x.studentId ?? '' } });
  return (
    <ChatQuery query={inbox} title={t.chat.errorTitle} head={<InboxHead />}>
      {(data) => (
        <InboxView
          data={data}
          today={today}
          filter={filter}
          onFilter={setFilter}
          search={{ query, onQuery: setQuery, ...search }}
          announcements={announcements}
          links={links.undelivered}
          opened={path.startsWith(PREFIX) ? path.slice(PREFIX.length) : undefined}
          onOpen={open}
          sendMany={sendMany}
        />
      )}
    </ChatQuery>
  );
}

/** MS-38 Suhbat. */
export function ChatThreadPage() {
  const { userId } = useParams({ from: '/staff/chat/$userId' });
  // Boshqa suhbatga oʻtilsa — qoralama, fayl va aylantirish joyi oʻshaniki.
  return <Thread key={userId} userId={userId} />;
}

function Thread({ userId }: { userId: string }) {
  const navigate = useNavigate();
  const me = useMe();
  const today = useToday();
  const query = useChatThread(userId);
  const { reply, handled } = useChatActions(userId);
  const draft = useDraft(userId, reply, useChatUpload());
  const card = (id: string) => void navigate({ to: '/staff/student/$id', params: { id } });
  return (
    <ChatQuery query={query} title={t.chat.thread.errorTitle}>
      {(thread) => (
        <ChatThreadView
          thread={thread}
          me={me.fullName}
          today={today}
          draft={draft}
          handling={handled.isPending}
          onHandled={() =>
            handled.mutate(undefined, { onError: (e) => draft.setNote(errorText(e)) })
          }
          onCard={me.activeRole === 'teacher' ? undefined : card}
        />
      )}
    </ChatQuery>
  );
}

/** Keng ekranda suhbat tanlanmaganda (split-view oʻng paneli). */
export const ChatPickPage = (): React.JSX.Element => <ChatPick />;

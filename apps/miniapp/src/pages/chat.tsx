import type { ChatListFilter } from '@lg/contracts';
import { useHaptic, useWide } from '@lg/ui-tg';
import { useNavigate, useParams, useRouterState } from '@tanstack/react-router';
import { Megaphone } from 'lucide-react';
import { useState } from 'react';
import { useChatActions, useChatPeople, useChatThread, useChatThreads } from '../data/chat.js';
import { useClock } from '../data/deps.js';
import { QueryView } from '../data/query-view.js';
import { ChatNewView } from '../screens/chat/new.js';
import { ChatPick, ChatThreadView } from '../screens/chat/thread.js';
import { miniappMessages as t } from '@lg/i18n';
import { chatLinksFor } from '../data/staff-menu.js';
import { type ChatLink, ChatThreadsView } from '../screens/chat/threads.js';
import { STAFF_ICONS } from '../screens/staff/menu-icons.js';
import { useMe } from '../session/session.js';
import { ErrorNotice } from './notice.js';

/** Toshkent boʻyicha bugungi kun — roʻyxat vaqti va kun ajratgichlari uchun. */
export const useToday = (): string => useClock().today();

const PREFIX = '/staff/chat/';

/** MS-37 Xabarlar (xodim va ustoz, ADR 0012). Keng ekranda ochiq suhbat belgilanadi. */
export function ChatThreadsPage() {
  const navigate = useNavigate();
  const path = useRouterState({ select: (s) => s.location.pathname });
  const [filter, setFilter] = useState<ChatListFilter>('all');
  const [q, setQ] = useState('');
  const query = useChatThreads(filter, q);
  // Birlashgan qidiruv: suhbatlar + (suhbati yoʻq) odamlar; filtr «Hammasi» boʻlgandagina.
  const people = useChatPeople(filter === 'all' ? q : '');
  const open = (userId: string) => void navigate({ to: '/staff/chat/$userId', params: { userId } });
  const today = useToday();
  const me = useMe();
  const staff = me.activeRole === 'admin' || me.activeRole === 'director';
  const broadcast: ChatLink[] =
    staff && me.permissions.includes('announcement.send')
      ? [
          {
            key: 'broadcast',
            label: t.staffAnn.addAll,
            icon: Megaphone,
            primary: true,
            onOpen: () => void navigate({ to: '/staff/announcements/new' }),
          },
        ]
      : [];
  const links: ChatLink[] = staff
    ? [
        ...broadcast,
        ...chatLinksFor(me.permissions).map((i) => ({
          key: i.key,
          label: t.staffMore.items[i.key],
          icon: STAFF_ICONS[i.key],
          onOpen: () => void navigate({ to: i.to }),
        })),
      ]
    : [];
  return (
    <QueryView query={query}>
      {(list) => (
        <ChatThreadsView
          links={links}
          items={list.items}
          people={people.data?.filter((x) => !list.items.some((i) => i.userId === x.userId))}
          onOpenPerson={(x) => open(x.userId)}
          filter={filter}
          q={q}
          today={today}
          active={path.startsWith(PREFIX) ? path.slice(PREFIX.length) : undefined}
          onFilter={setFilter}
          onQ={setQ}
          onOpen={(x) => open(x.userId)}
          onNew={() => void navigate({ to: '/staff/chat/new' })}
        />
      )}
    </QueryView>
  );
}

/** MS-38 Suhbat. */
export function ChatThreadPage() {
  const { userId } = useParams({ from: '/staff/chat/$userId' });
  const navigate = useNavigate();
  const haptic = useHaptic();
  const query = useChatThread(userId);
  const { reply, handled } = useChatActions(userId);
  const [text, setText] = useState('');
  const today = useToday();
  const wide = useWide();
  const me = useMe();
  return (
    <QueryView query={query}>
      {(thread) => {
        const studentId = thread.person.students[0]?.studentId;
        const canCard = me.activeRole !== 'teacher' && studentId;
        return (
          <>
            <ErrorNotice error={reply.error ?? handled.error} />
            <ChatThreadView
              key={userId}
              thread={thread}
              text={text}
              busy={reply.isPending}
              today={today}
              enterSends={wide}
              onText={setText}
              onSend={() =>
                reply.mutate(text.trim(), {
                  onSuccess: () => {
                    haptic.success();
                    setText('');
                  },
                  onError: () => haptic.error(),
                })
              }
              onHandled={() => handled.mutate()}
              onCard={
                canCard
                  ? () => void navigate({ to: '/staff/student/$id', params: { id: studentId } })
                  : undefined
              }
            />
          </>
        );
      }}
    </QueryView>
  );
}

/** Keng ekranda suhbat tanlanmaganda (split-view oʻng paneli). */
export const ChatPickPage = (): React.JSX.Element => <ChatPick />;

/** «Yangi xabar». */
export function ChatNewPage() {
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  const people = useChatPeople(q);
  return (
    <ChatNewView
      q={q}
      people={people.data}
      loading={people.isFetching}
      onQ={setQ}
      onPick={(x) =>
        void navigate({ to: '/staff/chat/$userId', params: { userId: x.userId }, replace: true })
      }
    />
  );
}

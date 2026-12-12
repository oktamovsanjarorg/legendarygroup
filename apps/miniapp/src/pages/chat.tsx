import type { ChatListFilter } from '@lg/contracts';
import { useHaptic } from '@lg/ui-tg';
import { useNavigate, useParams } from '@tanstack/react-router';
import { useState } from 'react';
import { useChatActions, useChatPeople, useChatThread, useChatThreads } from '../data/chat.js';
import { useClock } from '../data/deps.js';
import { QueryView } from '../data/query-view.js';
import { ChatThreadView } from '../screens/chat/thread.js';
import { ChatThreadsView } from '../screens/chat/threads.js';
import { ChatNewView } from '../screens/chat/new.js';
import { useMe } from '../session/session.js';
import { ErrorNotice } from './notice.js';

const DAY_MS = 86_400_000;

/** «Bugun» va «Kecha» (Toshkent) — kun ajratgichlari uchun. */
export function useDays() {
  const clock = useClock();
  const ymd = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Tashkent' });
  return { today: clock.today(), yesterday: ymd.format(new Date(clock.nowMs() - DAY_MS)) };
}

/** MS-37 Xabarlar (xodim va ustoz, ADR 0012). */
export function ChatThreadsPage() {
  const navigate = useNavigate();
  const [filter, setFilter] = useState<ChatListFilter>('all');
  const [q, setQ] = useState('');
  const query = useChatThreads(filter, q);
  const { today } = useDays();
  return (
    <QueryView query={query}>
      {(list) => (
        <ChatThreadsView
          items={list.items}
          filter={filter}
          q={q}
          today={today}
          onFilter={setFilter}
          onQ={setQ}
          onOpen={(x) => void navigate({ to: '/staff/chat/$userId', params: { userId: x.userId } })}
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
  const days = useDays();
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
              thread={thread}
              text={text}
              busy={reply.isPending}
              {...days}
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

/** MS-37 «Yangi xabar». */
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

import { miniappMessages as t } from '@lg/i18n';
import { useChatUpload, useMyChat, useMyChatSend } from '../data/chat.js';
import { useApi } from '../data/deps.js';
import { MyChatView } from '../screens/chat/mine.js';
import { ChatQuery } from '../screens/chat/state.js';
import { useDraft } from '../screens/chat/use-draft.js';
import { useMe } from '../session/session.js';
import { useToday } from './chat.js';

/** MG-12 / M-STU-05: ota-ona va oʻquvchining yozishmasi. */
export function MyChatPage() {
  const me = useMe();
  const viewOnly = Boolean(useApi().readOnly);
  const today = useToday();
  const query = useMyChat();
  const draft = useDraft(`mine:${me.id}`, useMyChatSend(), useChatUpload());
  return (
    <ChatQuery query={query} title={t.chat.errorTitle}>
      {(chat) => (
        <MyChatView
          chat={chat}
          role={me.activeRole === 'student' ? 'student' : 'guardian'}
          today={today}
          draft={draft}
          viewOnly={viewOnly}
        />
      )}
    </ChatQuery>
  );
}

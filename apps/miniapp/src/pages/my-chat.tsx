import { errorText } from '@lg/ui-core';
import { useHaptic } from '@lg/ui-tg';
import { useState } from 'react';
import { useMyChat, useMyChatSend } from '../data/chat.js';
import { QueryView } from '../data/query-view.js';
import { MyChatView } from '../screens/chat/mine.js';
import { useMe } from '../session/session.js';
import { useToday } from './chat.js';

/** MG-12 / M-STU-05: ota-ona va oʻquvchining yozishmasi. */
export function MyChatPage() {
  const me = useMe();
  const query = useMyChat();
  const send = useMyChatSend();
  const haptic = useHaptic();
  const [text, setText] = useState('');
  const today = useToday();
  return (
    <QueryView query={query}>
      {(chat) => (
        <MyChatView
          chat={chat}
          role={me.activeRole === 'student' ? 'student' : 'guardian'}
          text={text}
          busy={send.isPending}
          error={send.error ? errorText(send.error) : null}
          today={today}
          onText={setText}
          onSend={() =>
            send.mutate(text.trim(), {
              onSuccess: () => {
                haptic.success();
                setText('');
              },
              onError: () => haptic.error(),
            })
          }
        />
      )}
    </QueryView>
  );
}

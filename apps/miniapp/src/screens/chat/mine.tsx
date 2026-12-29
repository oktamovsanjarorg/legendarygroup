import type { MyChat } from '@lg/contracts';
import { miniappMessages } from '@lg/i18n';
import { Entries } from './bubbles.js';
import { ChatPage } from './chat-page.js';
import { Avatar, EmptyState, Toast } from './kit/index.js';
import type { DraftState } from './use-draft.js';
import { Writer } from './writer.js';

const c = miniappMessages.chat;
const m = c.mine;

interface Props {
  chat: MyChat;
  role: 'guardian' | 'student';
  today: string;
  draft: DraftState;
  /** Xodim ota-ona koʻzi bilan koʻryapti: yozib boʻlmaydi. */
  viewOnly: boolean;
}

/** MG-12, M-STU-05: markaz (ustoz) bilan bitta suhbat — eʼlonlar va bot xabarlari ham shu yerda. */
export function MyChatView({ chat, role, today, draft, viewOnly }: Props) {
  const { items } = chat;
  const guardian = role === 'guardian';
  const other = guardian ? m.center : m.teacher;
  return (
    <ChatPage
      testId="screen-my-chat"
      place="mine"
      avatar={<Avatar name={other} size={38} />}
      title={other}
      sub={m.sub}
      label={guardian ? m.log : m.logStudent}
      keys={items.map((x) => x.id)}
      mine={items.at(-1)?.direction === 'in'}
      footer={
        viewOnly ? (
          <p className="u-chatf-note">{m.viewOnly}</p>
        ) : (
          <Writer d={draft} placeholder={m.composer} />
        )
      }
    >
      {items.length === 0 ? (
        <EmptyState title={m.emptyTitle} text={guardian ? m.emptyText : m.emptyStudent} />
      ) : (
        <Entries
          items={items}
          today={today}
          mine
          me={null}
          onFail={() => draft.setNote(c.thread.openFailed)}
        />
      )}
      {draft.note ? <Toast>{draft.note}</Toast> : null}
    </ChatPage>
  );
}

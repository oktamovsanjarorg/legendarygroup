import type { ChatThread } from '@lg/contracts';
import { miniappMessages } from '@lg/i18n';
import { useState } from 'react';
import { Entries } from './bubbles.js';
import { ChatPage } from './chat-page.js';
import { parentOf } from './format.js';
import { Avatar, Icon, Row, Section, Sheet, SystemLine, Toast } from './kit/index.js';
import type { DraftState } from './use-draft.js';
import { Writer } from './writer.js';

const c = miniappMessages.chat;

/** Sarlavha ostidagi yozuv: «Tarix 9-A · oʻquvchi», ota-onada kimniki. */
export function whoIs(p: ChatThread['person']): string {
  if (p.role === 'guardian') return parentOf(p.students.map((s) => s.name));
  return [p.about, c.row.student].filter(Boolean).join(' · ');
}

interface Props {
  thread: ChatThread;
  /** Xodimning ismi. */
  me: string;
  today: string;
  draft: DraftState;
  onHandled: () => void;
  handling?: boolean;
  /** Oʻquvchi sahifasi (ustozda yoʻq). */
  onCard?: ((studentId: string) => void) | undefined;
}

/** «Oʻquvchi sahifasi»: bitta farzand boʻlsa — darhol, bir nechta boʻlsa — tanlov. */
function useCard({ thread, onCard }: Props) {
  const [open, setOpen] = useState(false);
  const [only, ...others] = onCard ? thread.person.students : [];
  const close = () => setOpen(false);
  const show = () => (only && others.length === 0 ? onCard?.(only.studentId) : setOpen(true));
  const sheet = open ? (
    <Sheet title={c.thread.children} onClose={close} closeLabel={c.thread.close}>
      <Section>
        {thread.person.students.map((s) => (
          <Row key={s.studentId} title={s.name} onClick={() => onCard?.(s.studentId)} />
        ))}
      </Section>
    </Sheet>
  ) : null;
  return { onOpen: only ? show : undefined, sheet };
}

function Actions({ phone, onOpen }: { phone: string | null; onOpen?: (() => void) | undefined }) {
  return (
    <>
      {phone ? (
        <a className="msg-act" href={`tel:${phone}`} title={phone} aria-label={c.call}>
          <Icon name="phone" />
        </a>
      ) : null}
      {onOpen ? (
        <button
          type="button"
          className="msg-act"
          aria-label={c.card}
          title={c.card}
          onClick={onOpen}
        >
          <Icon name="person" />
        </button>
      ) : null}
    </>
  );
}

/** MS-38: bitta odam bilan yozishma. Xodim yozgani bot orqali egasiga boradi. */
export function ChatThreadView(p: Props) {
  const { person, items, waiting } = p.thread;
  const { draft } = p;
  const card = useCard(p);
  return (
    <ChatPage
      testId="screen-thread"
      place={person.userId}
      avatar={<Avatar name={person.name} size={38} colorKey={person.userId} />}
      title={person.name}
      sub={whoIs(person)}
      onOpen={card.onOpen}
      actions={<Actions phone={person.phone} onOpen={card.onOpen} />}
      label={c.thread.log}
      keys={items.map((m) => m.id)}
      mine={items.at(-1)?.direction === 'out'}
      top={
        waiting ? (
          <div className="msg-waiting">
            <span>{c.waiting}</span>
            <button type="button" disabled={p.handling} onClick={p.onHandled}>
              {c.handled}
            </button>
          </div>
        ) : null
      }
      footer={
        person.reachable ? (
          <Writer d={draft} placeholder={c.thread.composer} />
        ) : (
          <p className="u-chatf-note">{c.thread.cannotWrite}</p>
        )
      }
    >
      {items.length === 0 ? <SystemLine day>{c.thread.empty}</SystemLine> : null}
      <Entries
        items={items}
        today={p.today}
        mine={false}
        me={p.me}
        onFail={() => draft.setNote(c.thread.openFailed)}
      />
      {card.sheet}
      {draft.note ? <Toast>{draft.note}</Toast> : null}
    </ChatPage>
  );
}

/** Keng ekranda suhbat tanlanmaganda (split-view oʻng paneli). */
export const ChatPick = () => (
  <div className="msg-fon msg-pick">
    <SystemLine day>{c.pick}</SystemLine>
  </div>
);

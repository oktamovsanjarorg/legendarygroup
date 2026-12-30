import { useTyping } from '@lg/ui-tg';
import { type ReactNode, useRef } from 'react';
import { ChatHead, ChatLog } from './kit/index.js';
import './messages.css';
import './desk.css';
import { usePageBox } from './use-page-box.js';
import { useStick } from './use-stick.js';

/** Yozishma sahifasi: xodim suhbati ham, ota-ona va oʻquvchiniki ham shu. */
export function ChatPage({
  testId,
  place,
  avatar,
  title,
  sub,
  onOpen,
  actions,
  label,
  keys,
  mine,
  top,
  footer,
  children,
}: {
  testId: string;
  /** Kimning yozishmasi: qaytganda oʻqib turgan joyi ochiladi. */
  place: string;
  avatar: ReactNode;
  title: string;
  sub?: string | undefined;
  onOpen?: (() => void) | undefined;
  actions?: ReactNode;
  label: string;
  /** Qatorlar kalitlari: aylantirish joyi birinchi va oxirgisiga qarab saqlanadi. */
  keys: readonly string[];
  /** Oxirgi xabar oʻzimniki. */
  mine: boolean;
  /** Sarlavha ostidagi qator. */
  top?: ReactNode;
  footer: ReactNode;
  children: ReactNode;
}) {
  const anchor = useRef<HTMLDivElement>(null);
  const page = useRef<HTMLElement>(null);
  const log = useRef<HTMLDivElement>(null);
  const typing = useTyping();
  usePageBox(anchor, page);
  useStick(log, { page: place, first: keys[0] ?? '', last: keys.at(-1) ?? '', mine });
  return (
    <>
      <div ref={anchor} />
      <section
        ref={page}
        className="msg-fon u-chatp msg-page"
        data-testid={testId}
        data-typing={typing || undefined}
      >
        <ChatHead avatar={avatar} title={title} sub={sub} onOpen={onOpen} actions={actions} />
        {top}
        <ChatLog label={label} box={log}>
          {children}
        </ChatLog>
        <footer className="u-chatf">{footer}</footer>
      </section>
    </>
  );
}

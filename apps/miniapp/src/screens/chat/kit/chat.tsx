import type { ReactNode, Ref } from 'react';
import { cx } from './cx.js';

/** Bitta xabar. `me` — oʻzimniki (oʻngda). `next` — shu odamning ketma-ket xabari. */
export function ChatBubble({
  me,
  next,
  from,
  time,
  bad,
  children,
}: {
  me?: boolean;
  next?: boolean;
  /** Matn ustida kimdan («Bot»). */
  from?: string | undefined;
  time?: string | undefined;
  /** Yetmagani: qizil qator. */
  bad?: string | undefined;
  children: ReactNode;
}) {
  return (
    <div className={cx('u-bub', me && 'u-bub-me', next && 'u-bub-next')}>
      {from ? <span className="u-bub-from">{from}</span> : null}
      {children}
      {time ? <time>{time}</time> : null}
      {bad ? <span className="u-bub-bad">{bad}</span> : null}
    </div>
  );
}

/** Oʻrtadagi kulrang qator; `day` — kun belgisi. */
export function SystemLine({ children, day }: { children: ReactNode; day?: boolean }) {
  return <div className={cx('u-sys', day && 'u-sys-day')}>{children}</div>;
}

export function ChatLog({
  children,
  label,
  box,
}: {
  children: ReactNode;
  label: string;
  box?: Ref<HTMLDivElement>;
}) {
  return (
    <div className="u-chat" role="log" aria-label={label} ref={box} tabIndex={-1}>
      {children}
    </div>
  );
}

/** Chat sarlavhasi: doira, ism, kimligi; `actions` — oʻngdagi tugmalar. Orqaga — Telegram tugmasi. */
export function ChatHead({
  avatar,
  title,
  sub,
  onOpen,
  actions,
}: {
  avatar: ReactNode;
  title: string;
  sub?: string | undefined;
  onOpen?: (() => void) | undefined;
  actions?: ReactNode;
}) {
  const body = (
    <>
      {avatar}
      <span className="u-chath-g">
        <h1>{title}</h1>
        {sub ? <p>{sub}</p> : null}
      </span>
    </>
  );
  return (
    <header className="u-chath">
      {onOpen ? (
        <button type="button" className="u-chath-b" onClick={onOpen}>
          {body}
        </button>
      ) : (
        <div className="u-chath-b">{body}</div>
      )}
      {actions}
    </header>
  );
}

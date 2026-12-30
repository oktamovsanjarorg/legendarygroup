import { useEffect, useRef, type MouseEvent, type PointerEvent, type ReactNode } from 'react';
import { cx } from './cx.js';
import { Icon } from './icon.js';

const HOLD_MS = 450;
const MOVE_PX = 10;

/**
 * Qatorni bosib turish (telefon) yoki o'ng tugma (kompyuter) — belgilash. Barmoq surilsa (ro'yxat aylanyapti)
 * bekor; bosib turilgandan keyingi oddiy bosish hodisasi yutiladi.
 */
function useHold(onHold: (() => void) | undefined, onTap: () => void) {
  const timer = useRef<number | undefined>(undefined);
  const start = useRef({ x: 0, y: 0 });
  const held = useRef(false);
  const stop = () => window.clearTimeout(timer.current);
  useEffect(() => stop, []);
  const hold = () => {
    stop();
    if (held.current) return;
    held.current = true;
    onHold?.();
  };
  return {
    onPointerDown: (e: PointerEvent) => {
      held.current = false;
      stop();
      if (!onHold || e.pointerType === 'mouse') return;
      start.current = { x: e.clientX, y: e.clientY };
      timer.current = window.setTimeout(hold, HOLD_MS);
    },
    onPointerMove: (e: PointerEvent) => {
      const { x, y } = start.current;
      if (Math.hypot(e.clientX - x, e.clientY - y) > MOVE_PX) stop();
    },
    onPointerUp: stop,
    onPointerCancel: stop,
    onContextMenu: (e: MouseEvent) => {
      if (!onHold) return;
      e.preventDefault();
      hold();
    },
    onClick: () => {
      if (held.current) held.current = false;
      else onTap();
    },
  };
}

export interface ChatRowProps {
  avatar: ReactNode;
  name: string;
  /** Ism yonida kulrang: guruhi yoki kimning ota-onasi. */
  note?: string | undefined;
  /** «Siz:» — oxirgi xabar ustozniki. */
  who?: string | undefined;
  text: string;
  time?: string | undefined;
  /** Ustozning xabari yetgan: vaqt oldida ✓. */
  sent?: boolean | undefined;
  unread?: number | undefined;
  /** LG: bot xabari yetmagan — qizil «!» (nomi). */
  bad?: string | undefined;
  /** Tepaga qadalgan (eʼlonlar). */
  pinned?: string;
  /** O'ngda ochiq turgan chat (kompyuter). */
  selected?: boolean;
  /** Belgilash rejimi: belgilangan yoki yo'q. `undefined` — rejim o'chiq. */
  picked?: boolean | undefined;
  pickLabel?: string | undefined;
  onOpen: () => void;
  onPick?: (() => void) | undefined;
}

function TopLine({ name, note, time, sent }: ChatRowProps) {
  return (
    <span className="u-cr-l">
      <b>{name}</b>
      {note ? <small>{note}</small> : null}
      {time ? (
        <time>
          {sent ? '✓ ' : null}
          {time}
        </time>
      ) : null}
    </span>
  );
}

function TextLine({ who, text, unread, pinned, bad }: ChatRowProps) {
  return (
    <span className="u-cr-l">
      <span className="u-cr-t">
        {who ? <i>{who} </i> : null}
        {text}
      </span>
      {bad ? (
        <em className="u-cr-bad" role="img" aria-label={bad}>
          !
        </em>
      ) : null}
      {unread ? <em>{unread}</em> : null}
      {pinned ? (
        <span className="u-cr-pin" role="img" aria-label={pinned}>
          📌
        </span>
      ) : null}
    </span>
  );
}

function PickButton({ picked, pickLabel, name, onPick }: ChatRowProps) {
  return (
    <button
      type="button"
      className={cx('u-cr-pick', picked && 'u-cr-picked')}
      aria-label={`${pickLabel}: ${name}`}
      tabIndex={picked === undefined ? 0 : -1}
      onClick={onPick}
    >
      <Icon name="check" />
    </button>
  );
}

/** Telegram chat ro'yxatidagidek qator (Ustoz platformasi, T-562). Chiziq matndan boshlanadi, butun qator bosiladi. */
export function ChatRow(p: ChatRowProps) {
  const picking = p.picked !== undefined;
  const press = useHold(picking ? undefined : p.onPick, picking && p.onPick ? p.onPick : p.onOpen);
  return (
    <div
      className={cx('u-cr', (p.selected || p.picked) && 'u-cr-on')}
      data-picking={picking || undefined}
    >
      <button
        type="button"
        className="u-cr-b"
        aria-current={p.selected ? 'true' : undefined}
        aria-pressed={p.picked}
        {...press}
      >
        {p.avatar}
        <span className="u-cr-m">
          <TopLine {...p} />
          <TextLine {...p} />
        </span>
      </button>
      {p.onPick ? <PickButton {...p} /> : null}
    </div>
  );
}

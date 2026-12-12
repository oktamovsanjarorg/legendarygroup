import type { ChatItem } from '@lg/contracts';
import { formatDate, formatTime, miniappMessages, toYmd } from '@lg/i18n';
import { Fragment } from 'react';
import { useChatMedia } from '../../data/chat.js';

const c = miniappMessages.chat;

/** Telegram'dagidek: ismga bogʻliq barqaror rang (har ochilishda bir xil). */
const AVATAR_TONES = [
  'bg-sky-500',
  'bg-emerald-500',
  'bg-amber-500',
  'bg-rose-500',
  'bg-violet-500',
  'bg-teal-500',
  'bg-orange-500',
] as const;

export function initials(name: string): string {
  const [a = '', b = ''] = name.trim().split(/\s+/);
  return `${a.charAt(0)}${b.charAt(0)}`.toUpperCase() || '?';
}

function toneOf(id: string): string {
  let h = 0;
  for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return AVATAR_TONES[h % AVATAR_TONES.length] ?? AVATAR_TONES[0];
}

export function Avatar({ id, name, size = 48 }: { id: string; name: string; size?: number }) {
  return (
    <span
      aria-hidden
      style={{ width: size, height: size, fontSize: size * 0.38 }}
      className={`flex shrink-0 items-center justify-center rounded-full font-semibold text-white ${toneOf(id)}`}
    >
      {initials(name)}
    </span>
  );
}

/** Kun sarlavhasi: «Bugun», «Kecha» yoki «12-dekabr». */
export function dayTitle(iso: string, today: string, yesterday: string): string {
  const day = toYmd(new Date(iso));
  if (day === today) return c.today;
  if (day === yesterday) return c.yesterday;
  return formatDate(new Date(iso), { withYear: false });
}

/** Roʻyxatdagi vaqt: bugun — soat, aks holda sana. */
export function listTime(iso: string, today: string): string {
  const d = new Date(iso);
  return toYmd(d) === today ? formatTime(d) : formatDate(d, { withYear: false });
}

/** Rasm — token bilan yuklanadi; yuklanguncha (yoki boʻlmasa) — yozuv. */
function Photo({ id }: { id: string }) {
  const url = useChatMedia(id);
  if (!url) return <span className="text-sm opacity-90">{c.media.photo}</span>;
  return <img src={url} alt={c.media.photo} className="max-h-64 rounded-xl object-cover" />;
}

function MediaLine({ item }: { item: ChatItem }) {
  if (!item.mediaKind) return null;
  if (item.mediaKind === 'photo') return <Photo id={item.id} />;
  return <span className="text-sm opacity-90">{c.media[item.mediaKind]}</span>;
}

/** Bitta xabar: kiruvchi — chapda, chiquvchi — oʻngda, bot xabari — markazda ixcham. */
export function Bubble({ item, mineSide }: { item: ChatItem; mineSide: 'in' | 'out' }) {
  const time = formatTime(new Date(item.createdAt));
  if (item.kind !== 'message') {
    const bad = item.kind === 'undelivered';
    return (
      <li
        className={`mx-auto flex max-w-[90%] flex-col gap-0.5 rounded-xl px-3 py-1.5 text-xs ${bad ? 'bg-danger/10 text-danger' : 'bg-surface-alt text-text-muted'}`}
      >
        <span className="font-semibold">{bad ? c.undelivered : `🤖 ${c.bot}`}</span>
        <span className="whitespace-pre-wrap break-words">{item.text}</span>
        <span className="self-end opacity-70">{time}</span>
      </li>
    );
  }
  const mine = item.direction === mineSide;
  const side = mine
    ? 'self-end rounded-br-sm bg-primary text-primary-text'
    : 'self-start rounded-bl-sm bg-bg text-text';
  return (
    <li className={`flex max-w-[85%] flex-col gap-1 rounded-2xl px-3.5 py-2 shadow-sm ${side}`}>
      {item.authorName && (
        <span className="text-xs font-semibold opacity-80">{item.authorName}</span>
      )}
      <MediaLine item={item} />
      {item.text && <p className="whitespace-pre-wrap break-words text-base">{item.text}</p>}
      <span className="self-end text-[11px] opacity-75">
        {item.channel === 'bot' ? `${c.viaBot} · ${time}` : time}
      </span>
    </li>
  );
}

interface TimelineProps {
  items: readonly ChatItem[];
  /** Kimning xabari oʻngda: xodimda — `out`, ota-ona/oʻquvchida — `in`. */
  mineSide: 'in' | 'out';
  today: string;
  yesterday: string;
}

/** Xabarlar kun ajratgichlari bilan (eskisi tepada). */
export function Timeline({ items, mineSide, today, yesterday }: TimelineProps) {
  return (
    <ul className="flex flex-col gap-2" aria-live="polite">
      {items.map((m, i) => {
        const day = dayTitle(m.createdAt, today, yesterday);
        const prev = items[i - 1];
        const showDay = !prev || dayTitle(prev.createdAt, today, yesterday) !== day;
        return (
          <Fragment key={m.id}>
            {showDay && (
              <li className="mx-auto rounded-full bg-surface-alt px-3 py-0.5 text-xs font-medium text-text-muted">
                {day}
              </li>
            )}
            <Bubble item={m} mineSide={mineSide} />
          </Fragment>
        );
      })}
    </ul>
  );
}

import type { ChatItem } from '@lg/contracts';
import { miniappMessages } from '@lg/i18n';
import { CheckCheck } from 'lucide-react';
import { Fragment } from 'react';
import { useChatMedia, useOpenChatMedia } from '../../data/chat.js';
import { dayLabel, hhmm } from './tg.js';

const c = miniappMessages.chat;

/** Rasm va ovoz — ichida; video va fayl — «ochish» (Sherzod kabi). */
export function Media({ m }: { m: ChatItem }) {
  const inline = m.mediaKind === 'photo' || m.mediaKind === 'voice' || m.mediaKind === 'audio';
  const q = useChatMedia(m.id, Boolean(m.mediaKind) && inline && m.kind === 'message');
  const open = useOpenChatMedia();
  if (!m.mediaKind) return null;
  if (inline && q.url)
    return m.mediaKind === 'photo' ? (
      <a href={q.url} target="_blank" rel="noreferrer" className="-mx-1.5 -mt-0.5 mb-1 block">
        <img src={q.url} alt={c.media.photo} className="max-h-80 w-full rounded-xl object-cover" />
      </a>
    ) : (
      <audio controls src={q.url} className="mb-1 w-64 max-w-full" />
    );
  return (
    <button
      type="button"
      onClick={() => open(m.id)}
      className="mb-1 text-sm font-semibold underline-offset-2 hover:underline"
    >
      {q.loading && inline ? c.loading : c.openMedia.replace('{kind}', c.media[m.mediaKind])}
    </button>
  );
}

function metaOf(m: ChatItem): string {
  const bot = m.kind !== 'message';
  const out = m.direction === 'out';
  const via = m.channel === 'app' ? c.viaApp : m.channel === 'web' && out ? c.viaWeb : null;
  return [bot ? c.bot : out ? m.authorName : null, bot ? null : via].filter(Boolean).join(' · ');
}

function tone(m: ChatItem): string {
  if (m.kind === 'undelivered') return 'bg-red-50 text-red-900 ring-1 ring-red-200';
  if (m.direction === 'in') return 'bg-white text-[#000]';
  return m.kind === 'bot' ? 'bg-[#f3fbe9] text-[#000]' : 'bg-[#e1f8cd] text-[#000]';
}

/** Bitta xabar: kiruvchi — oq, chapda; chiquvchi — yashil, oʻngda; bot xabari — ochroq; yetib bormagani — qizil. */
export function Bubble({ m }: { m: ChatItem }) {
  const out = m.direction === 'out';
  const bot = m.kind !== 'message';
  const problem = m.kind === 'undelivered';
  const meta = metaOf(m);
  return (
    <li className={`flex px-3 ${out ? 'justify-end' : 'justify-start'}`}>
      <div
        className={`relative max-w-[min(85%,560px)] rounded-2xl px-3 pt-1.5 pb-1.5 shadow-[0_1px_1px_rgba(0,0,0,.12)] ${tone(m)} ${out ? 'rounded-br-md' : 'rounded-bl-md'}`}
      >
        {meta && (
          <p
            className={`mb-0.5 text-xs font-semibold ${bot ? 'text-[#707579]' : 'text-[#3390ec]'}`}
          >
            {meta}
          </p>
        )}
        <Media m={m} />
        {m.text && (
          <p
            className={`leading-snug break-words whitespace-pre-wrap ${bot ? 'text-[14px] text-[#333]' : 'text-[15px]'}`}
          >
            {m.text}
          </p>
        )}
        <p
          className={`mt-0.5 -mb-0.5 flex items-center justify-end gap-1 text-[11px] ${out ? 'text-[#5ca853]' : 'text-[#a0acb6]'}`}
        >
          {hhmm(m.createdAt)}
          {out && !problem && <CheckCheck size={14} aria-hidden />}
        </p>
      </div>
    </li>
  );
}

/** Butun yozishma: kun ajratgichlari va xabarlar. */
export function TgMessages({ items, today }: { items: readonly ChatItem[]; today: string }) {
  return (
    <ul className="space-y-1.5 py-3" aria-live="polite">
      {items.map((m, i) => {
        const day = dayLabel(m.createdAt, today);
        const prev = items[i - 1];
        return (
          <Fragment key={m.id}>
            {(!prev || dayLabel(prev.createdAt, today) !== day) && (
              <li className="flex justify-center py-2">
                <span className="rounded-full bg-black/25 px-3 py-0.5 text-[13px] font-medium text-white">
                  {day}
                </span>
              </li>
            )}
            <Bubble m={m} />
          </Fragment>
        );
      })}
    </ul>
  );
}

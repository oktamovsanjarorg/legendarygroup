import type { ChatItem, MyChat } from '@lg/contracts';
import { miniappMessages } from '@lg/i18n';
import { MessageCircle } from 'lucide-react';
import { Fragment, useEffect, useRef } from 'react';
import { Composer } from './composer.js';
import { Media } from './messages.js';
import { dayLabel, FULL_HEIGHT, hhmm } from './tg.js';

const c = miniappMessages.chat;

/** Bitta xabar: oʻzimniki oʻngda (rangli), markaz/ustozniki chapda — ismi bilan (Sherzod kabi). */
function MyBubble({ m, other }: { m: ChatItem; other: string }) {
  const mine = m.direction === 'in';
  return (
    <div className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
      <div
        className={`max-w-[85%] rounded-2xl px-3.5 py-2 ${mine ? 'rounded-br-md bg-primary text-primary-text' : 'rounded-bl-md bg-bg text-text shadow-sm'}`}
      >
        {!mine && <p className="mb-0.5 text-xs font-bold text-primary">{m.authorName ?? other}</p>}
        <Media m={m} />
        {m.text && (
          <p className="text-[15px] leading-snug break-words whitespace-pre-wrap">{m.text}</p>
        )}
        <p className={`mt-0.5 text-right text-[10px] ${mine ? 'opacity-70' : 'text-text-muted'}`}>
          {hhmm(m.createdAt)}
        </p>
      </div>
    </div>
  );
}

interface Props {
  chat: MyChat;
  role: 'guardian' | 'student';
  text: string;
  busy: boolean;
  error?: string | null;
  today: string;
  onText: (v: string) => void;
  onSend: () => void;
}

/** MG-12 / M-STU-05: markaz (ustoz) bilan yozishma — Sherzod Mini App'idagi «Ustozga yozish» kabi. */
export function MyChatView(p: Props) {
  const end = useRef<HTMLDivElement>(null);
  const items = p.chat.items.filter((m) => m.kind === 'message');
  const guardian = p.role === 'guardian';
  const other = guardian ? c.mine.center : c.mine.teacher;
  useEffect(() => {
    end.current?.scrollIntoView?.({ block: 'end' });
  }, [items.length]);
  return (
    <div className={`${FULL_HEIGHT} text-text`}>
      <div className="min-h-0 flex-1 overflow-y-auto px-3 pt-3 pb-4">
        <div className="mb-4 px-1">
          <h1 className="text-xl font-extrabold">
            {guardian ? c.mine.guardianTitle : c.mine.studentTitle}
          </h1>
          <p className="text-sm text-text-muted">{c.mine.hint.replace('{who}', other)}</p>
        </div>
        {p.error && (
          <p role="alert" className="mb-3 rounded-xl bg-danger/10 px-3 py-2 text-sm text-danger">
            {p.error}
          </p>
        )}
        {items.length === 0 && (
          <div className="flex flex-col items-center gap-2 rounded-2xl bg-bg px-4 py-8 text-center">
            <MessageCircle className="text-primary" aria-hidden />
            <p className="font-bold">{c.mine.emptyTitle}</p>
            <p className="text-sm text-text-muted">
              {guardian ? c.mine.emptyHint : c.mine.emptyHintStudent}
            </p>
          </div>
        )}
        <div className="space-y-2">
          {items.map((m, i) => {
            const day = dayLabel(m.createdAt, p.today);
            const prev = items[i - 1];
            return (
              <Fragment key={m.id}>
                {(!prev || dayLabel(prev.createdAt, p.today) !== day) && (
                  <p className="py-2 text-center text-xs font-semibold text-text-muted">{day}</p>
                )}
                <MyBubble m={m} other={other} />
              </Fragment>
            );
          })}
        </div>
        <div ref={end} />
      </div>
      <Composer text={p.text} busy={p.busy} onText={p.onText} onSend={p.onSend} />
    </div>
  );
}

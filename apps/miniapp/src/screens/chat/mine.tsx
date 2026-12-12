import type { MyChat } from '@lg/contracts';
import { miniappMessages } from '@lg/i18n';
import { StateShell, TextArea, useMainButton } from '@lg/ui-tg';
import { MessageCircle } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { Timeline } from './kit.js';

const c = miniappMessages.chat;

interface Props {
  chat: MyChat;
  role: 'guardian' | 'student';
  text: string;
  busy: boolean;
  error?: string | null;
  today: string;
  yesterday: string;
  onText: (v: string) => void;
  onSend: () => void;
}

/** MG-12 / M-STU-05: markaz (ustoz) bilan yozishma — xodim javobi chapda, «Markaz» nomi bilan. */
export function MyChatView(p: Props) {
  const end = useRef<HTMLDivElement>(null);
  useMainButton({
    text: c.send,
    visible: p.text.trim() !== '',
    loading: p.busy,
    onClick: p.onSend,
  });
  useEffect(() => {
    end.current?.scrollIntoView?.({ block: 'end' });
  }, [p.chat.items.length]);
  const items = p.chat.items.map((m) =>
    m.direction === 'out' ? { ...m, authorName: m.authorName ?? c.mine.center } : m,
  );
  return (
    <main className="flex flex-col gap-3 p-2 pt-3 pb-6">
      <header className="px-2">
        <h1 className="text-xl font-bold text-text">
          {p.role === 'guardian' ? c.mine.guardianTitle : c.mine.studentTitle}
        </h1>
        <p className="text-sm text-text-muted">{c.mine.hint}</p>
      </header>
      {items.length === 0 ? (
        <StateShell
          icon={<MessageCircle className="size-10" aria-hidden />}
          title={c.mine.emptyTitle}
          hint={c.mine.emptyHint}
        />
      ) : (
        <Timeline items={items} mineSide="in" today={p.today} yesterday={p.yesterday} />
      )}
      <div ref={end} />
      {p.error && (
        <p role="alert" className="rounded-xl bg-danger/10 px-3 py-2 text-sm text-danger">
          {p.error}
        </p>
      )}
      <TextArea
        label={c.message}
        placeholder={c.placeholder}
        rows={Math.min(6, Math.max(2, p.text.split('\n').length))}
        value={p.text}
        maxLength={3000}
        onChange={(e) => p.onText(e.target.value)}
      />
    </main>
  );
}

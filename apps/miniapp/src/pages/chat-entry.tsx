import { miniappMessages as t } from '@lg/i18n';
import { ListItem, Section } from '@lg/ui-tg';
import { useNavigate } from '@tanstack/react-router';
import { MessageCircle } from 'lucide-react';
import { useChatWaiting } from '../data/chat.js';
import { useMe } from '../session/session.js';

/** Ustoz «Bugun»ida (MT-01): oʻz guruhlaridagi ota-ona va oʻquvchilar bilan yozishma (FR-MSG-5). */
export function TeacherChatEntry() {
  const me = useMe();
  const navigate = useNavigate();
  const allowed = me.permissions.includes('chat.handle_own');
  const waiting = useChatWaiting(allowed);
  if (!allowed) return null;
  const n = waiting.data ?? 0;
  return (
    <Section>
      <ListItem
        before={<MessageCircle className="size-5 text-primary" aria-hidden />}
        title={t.chat.title}
        subtitle={n > 0 ? t.chat.todo.replace('{n}', String(n)) : undefined}
        after={
          n > 0 ? (
            <span className="rounded-full bg-primary px-2 text-sm text-primary-text">{n}</span>
          ) : undefined
        }
        chevron
        onClick={() => void navigate({ to: '/staff/chat' })}
      />
    </Section>
  );
}

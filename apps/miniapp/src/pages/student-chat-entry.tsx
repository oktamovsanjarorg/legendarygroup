import { miniappMessages as t } from '@lg/i18n';
import { InlineButton } from '@lg/ui-tg';
import { useNavigate } from '@tanstack/react-router';

/** Oʻquvchi «Bugun»ida (M-STU-01): «💬 Ustozga yozish» (M-STU-05). */
export function StudentChatEntry() {
  const navigate = useNavigate();
  return (
    <div className="px-2 pb-6">
      <InlineButton onClick={() => void navigate({ to: '/chat' })}>
        {t.chat.mine.openStudent}
      </InlineButton>
    </div>
  );
}

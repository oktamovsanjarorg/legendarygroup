import { CHAT_TEXT_MAX } from '@lg/contracts';
import { miniappMessages } from '@lg/i18n';
import { Send } from 'lucide-react';

const c = miniappMessages.chat;

interface Props {
  text: string;
  busy: boolean;
  onText: (v: string) => void;
  onSend: () => void;
  /** Kompyuterda Enter — yuborish, Shift+Enter — yangi qator (telefonda Enter — yangi qator). */
  enterSends?: boolean;
}

/**
 * Pastdagi yozish maydoni — Telegram kabi: matn + dumaloq «Yuborish» tugmasi (Sherzod loyihasidagidek).
 * Chatda MainButton ishlatilmaydi: yozish va yuborish bitta qatorda boʻlishi kerak (11-ux §8).
 */
export function Composer({ text, busy, onText, onSend, enterSends = false }: Props) {
  const submit = () => {
    if (text.trim() && !busy) onSend();
  };
  return (
    <form
      className="flex shrink-0 items-end gap-2 border-t border-border bg-bg px-2 pt-2"
      style={{ paddingBottom: 'calc(0.5rem + var(--lg-safe-bottom, 0px))' }}
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <textarea
        aria-label={c.placeholder}
        value={text}
        onChange={(e) => onText(e.target.value)}
        onKeyDown={(e) => {
          if (enterSends && e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            submit();
          }
        }}
        rows={Math.min(6, Math.max(1, text.split('\n').length))}
        maxLength={CHAT_TEXT_MAX}
        placeholder={c.placeholder}
        className="max-h-40 min-h-[42px] flex-1 resize-none rounded-2xl bg-surface-alt px-4 py-2.5 text-base text-text outline-none"
      />
      <button
        type="submit"
        aria-label={c.send}
        disabled={!text.trim() || busy}
        className="flex size-[42px] shrink-0 items-center justify-center rounded-full bg-primary text-primary-text disabled:opacity-40"
      >
        <Send size={19} aria-hidden />
      </button>
    </form>
  );
}

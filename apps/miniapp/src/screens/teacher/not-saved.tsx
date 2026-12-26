import { formatDate, formatTime, miniappMessages as t } from '@lg/i18n';
import { InlineButton } from '@lg/ui-tg';
import { CloudAlert } from 'lucide-react';
import type { NotSaved } from '../../data/not-saved.js';

const n = t.notSaved;

function lessonText(item: NotSaved): string {
  if (!item.label) return n.unknownLesson;
  const at = new Date(item.label.startsAt);
  return `${item.label.groupName} · ${formatDate(at, { withYear: false })}, ${formatTime(at)}`;
}

interface Props {
  items: readonly NotSaved[];
  onOpen: (item: NotSaved) => void;
  onDismiss: (item: NotSaved) => void;
}

/**
 * Internetsiz yozilgan, keyin server rad etgan davomat va baholar: qaysi dars, kim, nega.
 * Oʻzi yoʻqolmaydi — «Tushunarli» bosilguncha yoki dars qayta saqlanguncha turadi.
 */
export function NotSavedView({ items, onOpen, onDismiss }: Props) {
  if (items.length === 0) return null;
  return (
    <section role="alert" aria-label={n.label} className="flex flex-col gap-2 px-4 pt-3">
      {items.map((item) => (
        <div
          key={`${item.kind}:${item.lessonId}`}
          className="flex gap-3 rounded-xl bg-danger-bg p-3 text-sm text-danger"
        >
          <CloudAlert className="mt-0.5 size-5 shrink-0" aria-hidden />
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <p className="font-semibold">{n.title[item.kind]}</p>
            <p className="break-words font-medium">{lessonText(item)}</p>
            {item.label && <p className="max-h-24 overflow-y-auto break-words">{item.label.who}</p>}
            <p className="break-words">{n.reason.replace('{reason}', item.reason)}</p>
            <div className="flex flex-wrap gap-x-4">
              <InlineButton onClick={() => onOpen(item)}>{n.open}</InlineButton>
              <InlineButton onClick={() => onDismiss(item)}>{n.dismiss}</InlineButton>
            </div>
          </div>
        </div>
      ))}
    </section>
  );
}

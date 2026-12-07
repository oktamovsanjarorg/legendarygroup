import { miniappMessages as t } from '@lg/i18n';
import { ListItem, Section } from '@lg/ui-tg';
import { CheckCircle2 } from 'lucide-react';
import type { TodoItem } from '../../data/staff-todo.js';

const DOT: Record<TodoItem['tone'], string> = {
  danger: 'bg-danger',
  warning: 'bg-warning',
  muted: 'bg-text-muted',
};

/** «Kutayotgan ishlar» (T-220): nima qilish kerak — gap bilan; bosilsa — aynan o'sha joy. */
export function TodoList({
  items,
  onOpen,
}: {
  items: readonly TodoItem[];
  onOpen: (item: TodoItem) => void;
}) {
  if (items.length === 0)
    return (
      <div
        role="status"
        className="mx-2 flex gap-3 rounded-xl bg-success-bg p-4 text-success desk:mx-0"
      >
        <CheckCircle2 className="mt-0.5 size-5 shrink-0" aria-hidden />
        <div>
          <p className="font-semibold">{t.todo.allDone}</p>
          <p className="text-sm">{t.todo.allDoneHint}</p>
        </div>
      </div>
    );
  return (
    <Section title={t.todo.title}>
      {items.map((i) => (
        <ListItem
          key={i.key}
          title={<span className="font-medium">{i.title}</span>}
          subtitle={i.hint}
          before={<span className={`block size-2.5 rounded-full ${DOT[i.tone]}`} aria-hidden />}
          chevron
          onClick={() => onOpen(i)}
        />
      ))}
    </Section>
  );
}

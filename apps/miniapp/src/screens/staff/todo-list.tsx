import { miniappMessages as t } from '@lg/i18n';
import { type IconTone, ListItem, Section, ToneIcon } from '@lg/ui-tg';
import { CheckCircle2, CircleAlert, Clock, type LucideIcon, UserX } from 'lucide-react';
import type { OwnIcon, TodoItem } from '../../data/staff-todo.js';
import { STAFF_ICONS, toneOf } from './menu-icons.js';

/** Menyuda bandi yoʻq ishlar belgisi. */
const OWN: Record<OwnIcon, readonly [LucideIcon, IconTone]> = {
  unmarked: [Clock, 'red'],
  oldUnmarked: [Clock, 'amber'],
  absent: [UserX, 'rose'],
  behind: [CircleAlert, 'red'],
};
const isOwn = (icon: TodoItem['icon']): icon is OwnIcon => icon in OWN;

function TodoIcon({ icon }: { icon: TodoItem['icon'] }) {
  const [Icon, tone] = isOwn(icon) ? OWN[icon] : [STAFF_ICONS[icon], toneOf(icon)];
  return <ToneIcon icon={Icon} tone={tone} size="md" />;
}

/** Kutayotgan ish yoʻq — yashil qator. */
export const AllDone = () => (
  <div role="status" className="flex gap-3 rounded-[18px] bg-success-bg p-4 text-success">
    <CheckCircle2 className="mt-0.5 size-5 shrink-0" aria-hidden />
    <div>
      <p className="font-semibold">{t.todo.allDone}</p>
      <p className="text-sm">{t.todo.allDoneHint}</p>
    </div>
  </div>
);

/** Soʻrov qatori: bittadan koʻp boʻlsa — soni, keyin «Koʻrish» (butun qator bosiladi). */
const ViewMark = ({ count }: { count: TodoItem['count'] }) => (
  <span className="flex items-center gap-2.5">
    {count !== 1 && <span className="text-lg font-bold text-text tabular-nums">{count}</span>}
    <span className="rounded-xl bg-primary/10 px-3 py-2 font-semibold whitespace-nowrap text-link">
      {t.todo.view}
    </span>
  </span>
);

const trailing = (i: TodoItem) => {
  if (i.request) return { after: <ViewMark count={i.count} /> };
  return i.count === undefined ? { chevron: true } : { count: i.count };
};

/** «Eʼtibor kerak» (T-220, T-551): belgisi, nomi, qisqa izohi va soni; bosilsa — aynan oʻsha joy. */
export function TodoList({
  items,
  onOpen,
}: {
  items: readonly TodoItem[];
  onOpen: (item: TodoItem) => void;
}) {
  if (items.length === 0) return null;
  return (
    <Section title={t.todo.title}>
      {items.map((i) => (
        <ListItem
          key={i.key}
          before={<TodoIcon icon={i.icon} />}
          title={i.title}
          subtitle={i.hint}
          {...trailing(i)}
          onClick={() => onOpen(i)}
        />
      ))}
    </Section>
  );
}

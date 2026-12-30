import type { GroupListItem } from '@lg/contracts';
import { Avatar, ListItem, Section } from '@lg/ui-tg';
import { scheduleText } from '../../data/staff-groups.js';
import { groupMark } from '../../data/student-card.js';
import { EmptyRow } from './form-kit.js';

export type GroupOption = Pick<GroupListItem, 'id' | 'name'> &
  Partial<Pick<GroupListItem, 'slots' | 'course'>>;

const Dot = ({ on }: { on: boolean }) => (
  <span
    aria-hidden
    className={`inline-block size-6 shrink-0 rounded-full align-middle ${on ? 'border-[7px] border-primary' : 'border-2 border-text-muted/40'}`}
  />
);

/** Guruh tanlash: belgisi, jadvali va doiracha. */
export function GroupRadio(p: {
  title: string;
  empty?: string;
  groups: readonly GroupOption[];
  value: string | null;
  hint?: (g: GroupOption) => string | undefined;
  onChange: (id: string) => void;
}) {
  const hint = p.hint ?? ((g: GroupOption) => scheduleText(g.slots ?? []) || g.course?.name);
  return (
    <Section title={p.title}>
      {p.groups.length === 0 && <EmptyRow text={p.empty ?? ''} />}
      {p.groups.map((g) => (
        <ListItem
          key={g.id}
          before={<Avatar name={g.name} text={groupMark(g.name)} />}
          title={g.name}
          subtitle={hint(g)}
          after={<Dot on={g.id === p.value} />}
          selected={g.id === p.value}
          onClick={() => p.onChange(g.id)}
        />
      ))}
    </Section>
  );
}

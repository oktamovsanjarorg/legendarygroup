import type { ChatInbox } from '@lg/contracts';
import { miniappMessages } from '@lg/i18n';
import { type InboxFilter, type InboxSort, isFiltered, toggled } from './inbox-model.js';
import {
  Button,
  ButtonRow,
  Chips,
  FieldGroup,
  Row,
  Section,
  Segmented,
  Sheet,
} from './kit/index.js';

const c = miniappMessages.chat;
const f = c.filter;
const SORTS: { value: InboxSort; label: string }[] = [
  { value: 'recent', label: f.sortRecent },
  { value: 'name', label: f.sortName },
];

/** Tanlangan filtr bitta yozuvda: «Tarix 9-A, qarzdor, Ism boʻyicha»; tanlanmagan boʻlsa `null`. */
export function filterLabel(v: InboxFilter, groups: ChatInbox['groups']): string | null {
  if (!isFiltered(v)) return null;
  return [
    groups.find((g) => g.id === v.groupId)?.name,
    ...v.tags.map((tag) => c.tags[tag]),
    v.sort === 'name' ? f.sortName : null,
  ]
    .filter(Boolean)
    .join(', ');
}

/** Guruh, teg, tartib va «Bir nechtasini tanlash» — pastdan oynada (tanlov darhol qoʻllanadi). */
export function FilterSheet({
  value,
  onChange,
  groups,
  tags,
  onPickMany,
  onClose,
}: {
  value: InboxFilter;
  onChange: (v: InboxFilter) => void;
  groups: ChatInbox['groups'];
  tags: ChatInbox['tags'];
  onPickMany: () => void;
  onClose: () => void;
}) {
  const set = (over: Partial<InboxFilter>) => onChange({ ...value, ...over });
  const pickMany = () => {
    onClose();
    onPickMany();
  };
  return (
    <Sheet title={f.title} onClose={onClose} closeLabel={f.done}>
      <Section>
        <Row center title={f.pickMany} onClick={pickMany} />
      </Section>
      {groups.length > 0 ? (
        <FieldGroup label={f.group}>
          <Chips
            label={f.group}
            options={[
              { value: '', label: f.allGroups },
              ...groups.map((g) => ({ value: g.id, label: g.name })),
            ]}
            selected={[value.groupId]}
            onToggle={(id) => set({ groupId: id === value.groupId ? '' : id })}
          />
        </FieldGroup>
      ) : null}
      <FieldGroup label={f.tags}>
        <Chips
          label={f.tags}
          options={tags.map((tag) => ({ value: tag, label: c.tags[tag] }))}
          selected={value.tags}
          onToggle={(tag) => set({ tags: toggled(value.tags, tag) })}
        />
      </FieldGroup>
      <FieldGroup label={f.sort}>
        <Segmented
          label={f.sort}
          options={SORTS}
          value={value.sort}
          onChange={(sort) => set({ sort })}
        />
      </FieldGroup>
      <ButtonRow>
        <Button onClick={onClose}>{f.done}</Button>
      </ButtonRow>
    </Sheet>
  );
}

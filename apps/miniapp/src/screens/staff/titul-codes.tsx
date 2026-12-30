import type { StudentTeacherCode } from '@lg/contracts';
import { miniappMessages as t } from '@lg/i18n';
import { BottomSheet, ListItem, PrimaryButton, Section } from '@lg/ui-tg';
import type { ReactNode } from 'react';
import type { TitulCode } from '../../data/titul-code.js';
import { TitulCodeRow } from './titul-code-row.js';

const c = t.titul;

/** Kartadagi titul kodi: bitta ustoz — bitta qator; bir nechta ustoz boʻlsa ismi yoziladi. */
export function TitulCodes(p: {
  items: readonly StudentTeacherCode[];
  onEdit?: ((item: StudentTeacherCode) => void) | undefined;
}) {
  if (p.items.length === 0) return null;
  const many = p.items.length > 1;
  return (
    <Section title={many ? c.title : undefined}>
      {p.items.map((i) => (
        <ListItem
          key={i.teacherId}
          title={many ? i.groups.map((g) => g.name).join(', ') : c.label}
          subtitle={i.teacherName}
          after={
            <span
              className={
                i.code === null ? 'text-text-muted' : 'text-xl font-bold text-text tabular-nums'
              }
            >
              {i.code ?? c.none}
            </span>
          }
          chevron={p.onEdit !== undefined}
          onClick={p.onEdit && (() => p.onEdit?.(i))}
        />
      ))}
    </Section>
  );
}

/** Kodni oʻzgartirish oynasi: band kod yozilsa — kimniki va boʻsh kod shu yerning oʻzida. */
export function TitulCodeSheet(p: {
  view: TitulCode;
  disabled: boolean;
  error?: ReactNode;
  onSave: () => void;
  onClose: () => void;
}) {
  return (
    <BottomSheet label={c.edit} onClose={p.onClose}>
      <h2 className="px-1 text-xl font-bold text-text">{c.edit}</h2>
      <ul className="rounded-[18px] bg-surface">
        <TitulCodeRow {...p.view} />
      </ul>
      {p.error}
      <p className="px-1 text-sm text-text-muted">{c.editHint}</p>
      <PrimaryButton disabled={p.disabled} onClick={p.onSave}>
        {c.save}
      </PrimaryButton>
    </BottomSheet>
  );
}

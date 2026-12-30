import type { ArchivedItem, ArchiveKind, ExpenseCategory } from '@lg/contracts';
import { formatDate, formatMoney, miniappMessages as t } from '@lg/i18n';
import { EmptyState, ListItem, Section } from '@lg/ui-tg';
import { useState } from 'react';
import { cardText } from '../../data/staff-settings.js';
import { Screen } from './form-kit.js';
import { ConfirmSheet } from './kit.js';

const c = t.archive;

export interface ArchiveGroup {
  kind: ArchiveKind;
  items: readonly ArchivedItem[];
}

function title(kind: ArchiveKind, x: ArchivedItem): string {
  if (kind === 'payment_card') return cardText(x.title);
  if (kind !== 'expense') return x.title;
  return x.title || t.fin.categories[x.category as ExpenseCategory];
}

const about = (x: ArchivedItem): string =>
  [
    x.detail,
    x.amount && formatMoney(BigInt(x.amount)),
    x.date && formatDate(new Date(x.date), { withYear: true }),
  ]
    .filter(Boolean)
    .join(', ');

/** Qachon va kim — toʻliq koʻrinsin (`meta` qisqartirilmaydi). */
const removed = (x: ArchivedItem): string =>
  [c.deleted.replace('{date}', formatDate(new Date(x.archivedAt))), x.archivedBy]
    .filter(Boolean)
    .join(', ');

/** T-605 «Arxiv»: oʻchirilganlar turi boʻyicha; bosilsa — qaytarish soʻraladi. */
export function ArchiveView(p: {
  groups: readonly ArchiveGroup[];
  error?: string | undefined;
  busy?: boolean;
  onRestore: (kind: ArchiveKind, id: string) => void;
}) {
  const [asked, setAsked] = useState<{ kind: ArchiveKind; item: ArchivedItem }>();
  const shown = p.groups.filter((g) => g.items.length > 0);
  return (
    <Screen title={c.title} narrow>
      {p.error && (
        <p role="alert" className="px-1 text-base text-danger">
          {p.error}
        </p>
      )}
      {shown.length === 0 && <EmptyState title={c.empty} />}
      {shown.map((g) => (
        <Section key={g.kind} title={c.kinds[g.kind]}>
          {g.items.map((item) => (
            <ListItem
              key={item.id}
              title={title(g.kind, item)}
              subtitle={about(item)}
              meta={<span className="text-sm text-text-muted">{removed(item)}</span>}
              after={<span className="text-base font-semibold text-primary">{c.restore}</span>}
              onClick={p.busy ? undefined : () => setAsked({ kind: g.kind, item })}
            />
          ))}
        </Section>
      ))}
      <ConfirmSheet
        open={asked !== undefined}
        title={c.restoreTitle}
        action={c.restore}
        onClose={() => setAsked(undefined)}
        onConfirm={() => asked && p.onRestore(asked.kind, asked.item.id)}
      >
        {asked && (
          <p className="px-4 pb-2 text-center text-base text-text">
            {title(asked.kind, asked.item)}
          </p>
        )}
      </ConfirmSheet>
    </Screen>
  );
}

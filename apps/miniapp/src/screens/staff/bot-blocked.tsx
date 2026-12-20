import type { BotBlockedItem } from '@lg/contracts';
import { formatDate, miniappMessages as t } from '@lg/i18n';
import { EmptyState, ListItem, Section } from '@lg/ui-tg';
import { Ban } from 'lucide-react';
import { Screen } from './form-kit.js';

const c = t.botBlocked;

function subtitle(x: BotBlockedItem): string {
  const who =
    x.kind === 'guardian' ? c.guardianOf.replace('{names}', x.studentNames.join(', ')) : c.student;
  return [who, x.groups.join(', ')].filter(Boolean).join(' · ');
}

/** T-523 «Botni bloklaganlar»: kim, kimning ota-onasi, guruh, qachondan; bosilsa — oʻquvchi kartasi. */
export function BotBlockedView(p: {
  items: readonly BotBlockedItem[];
  onOpen: (studentId: string) => void;
}) {
  return (
    <Screen title={c.title} subtitle={c.hint}>
      {p.items.length === 0 ? (
        <EmptyState title={c.empty} hint={c.emptyHint} />
      ) : (
        <Section>
          {p.items.map((x) => {
            const sid = x.studentIds[0];
            return (
              <ListItem
                key={`${x.kind}-${x.userId}`}
                before={<Ban className="size-5 text-warning" aria-hidden />}
                title={x.name}
                subtitle={subtitle(x)}
                after={
                  <span className="text-sm text-text-muted">
                    {formatDate(new Date(x.blockedAt))}
                  </span>
                }
                chevron={sid !== undefined}
                onClick={sid ? () => p.onOpen(sid) : undefined}
              />
            );
          })}
        </Section>
      )}
    </Screen>
  );
}

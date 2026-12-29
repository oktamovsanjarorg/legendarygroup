import type { GuardianCoverage } from '@lg/contracts';
import { miniappMessages as t } from '@lg/i18n';
import { EmptyState, ListItem, Section } from '@lg/ui-tg';
import { QrCode } from 'lucide-react';

const p = t.parentless;

/** F-01 ota-onasiz oʻquvchilar (Q-9 a): guruhlar boʻyicha son; guruhdan QR varaq olinadi. */
export function ParentlessView(props: {
  data: GuardianCoverage;
  busyGroupId: string | null;
  note: string | null;
  onSheet: (groupId: string) => void;
  onList: () => void;
}) {
  const { data } = props;
  return (
    <main className="flex flex-col gap-3 px-3.5 pt-3 pb-6">
      <h1 className="px-1 text-2xl font-bold text-text">{p.title}</h1>
      {data.withoutParent === 0 ? (
        <EmptyState title={p.empty} hint={p.emptyHint} />
      ) : (
        <>
          <p className="px-1 text-base text-text">
            {p.summary
              .replace('{n}', String(data.withoutParent))
              .replace('{total}', String(data.total))}
          </p>
          <p className="px-1 text-sm text-text-muted">{p.hint}</p>
          {props.note && (
            <p role="status" className="mx-2 rounded-xl bg-success-bg p-3 text-sm text-success">
              {props.note}
            </p>
          )}
          <Section>
            {data.groups.map((g) => (
              <ListItem
                key={g.groupId}
                before={<QrCode className="size-5 text-accent" aria-hidden />}
                title={g.name}
                subtitle={`${p.group.replace('{n}', String(g.withoutParent))} · ${p.sendSheet}`}
                disabled={props.busyGroupId !== null}
                onClick={() => props.onSheet(g.groupId)}
              />
            ))}
          </Section>
          <Section>
            <ListItem title={p.list} chevron onClick={props.onList} />
          </Section>
        </>
      )}
    </main>
  );
}

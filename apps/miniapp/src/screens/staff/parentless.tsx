import type { GuardianCoverage } from '@lg/contracts';
import { miniappMessages as t } from '@lg/i18n';
import { Avatar, EmptyState, ListItem, Section } from '@lg/ui-tg';
import { QrCode } from 'lucide-react';

const p = t.parentless;

/** F-01 «Ota-onasi botda yoʻq»: tepada guruh QR'lari, ostida oʻquvchilar (bosilsa — profili). */
export function ParentlessView(props: {
  data: GuardianCoverage;
  onGroup: (groupId: string) => void;
  onStudent: (studentId: string) => void;
}) {
  const { data } = props;
  return (
    <main className="flex flex-col gap-3 px-3.5 pt-3 pb-6">
      <h1 className="px-1 text-2xl font-bold text-balance text-text">{p.title}</h1>
      {data.withoutParent === 0 && <EmptyState title={p.empty} hint={p.emptyHint} />}
      {data.groups.length > 0 && (
        <Section title={p.groups}>
          {data.groups.map((g) => (
            <ListItem
              key={g.groupId}
              before={<QrCode className="size-5 text-accent" aria-hidden />}
              title={g.name}
              after={p.group.replace('{n}', String(g.offBot))}
              chevron
              onClick={() => props.onGroup(g.groupId)}
            />
          ))}
        </Section>
      )}
      {data.students.length > 0 && (
        <Section title={p.students}>
          {data.students.map((s) => (
            <ListItem
              key={s.studentId}
              before={<Avatar name={s.fullName} />}
              title={s.fullName}
              subtitle={s.groups.join(', ')}
              chevron
              onClick={() => props.onStudent(s.studentId)}
            />
          ))}
        </Section>
      )}
    </main>
  );
}

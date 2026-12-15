import type { StudentListRow } from '@lg/contracts';
import { miniappMessages as t } from '@lg/i18n';
import { ListItem, Section } from '@lg/ui-tg';
import { UserPlus } from 'lucide-react';

const c = t.staffExisting;

/**
 * 45-band: yangi oʻquvchi kiritilayotganda bazada xuddi shu oʻquvchi bor — ism qayta yozilmaydi,
 * bazadagisi boshqa guruhga qoʻshiladi (bir oʻquvchi — bir nechta guruh, toʻlov har guruhga alohida).
 */
export function ExistingStudentNotice(p: {
  matches: readonly StudentListRow[];
  onAddToGroup: (id: string) => void;
}) {
  if (p.matches.length === 0) return null;
  return (
    <section role="status" className="flex flex-col gap-2 rounded-2xl bg-warning-bg p-3">
      <p className="px-1 text-base font-semibold text-text">{c.title}</p>
      <p className="px-1 text-sm text-text-muted">{c.hint}</p>
      <Section>
        {p.matches.map((s) => (
          <ListItem
            key={s.id}
            before={<UserPlus className="size-5 text-link" aria-hidden />}
            title={s.fullName}
            subtitle={s.groups.length > 0 ? s.groups.map((g) => g.name).join(', ') : c.noGroup}
            after={<span className="text-sm font-semibold text-link">{c.add}</span>}
            onClick={() => p.onAddToGroup(s.id)}
          />
        ))}
      </Section>
    </section>
  );
}

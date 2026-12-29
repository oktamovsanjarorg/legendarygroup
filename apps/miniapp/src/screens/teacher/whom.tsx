import type { TestAudienceOptions } from '@lg/contracts';
import { miniappMessages as t, normalizeUz } from '@lg/i18n';
import {
  CheckItem,
  EmptyState,
  ListItem,
  SearchField,
  Section,
  StatusChip,
  useMainButton,
} from '@lg/ui-tg';
import { UserRound } from 'lucide-react';
import { useState } from 'react';
import {
  allGroupsOn,
  audienceCount,
  chosen,
  isEmpty,
  toggleAll,
  toggleGroup,
  toggleStudent,
  type Whom,
} from '../../data/test-whom.js';

const w = t.testWhom;
const students = (n: number) => t.testsHub.students.replace('{n}', String(n));

interface Props {
  options: TestAudienceOptions;
  whom: Whom;
  onChange: (next: Whom) => void;
  onDone: () => void;
}

interface WhomProps extends Props {
  onStudents: () => void;
  /** Direktor/Administrator — «Hamma guruhlar» (ustozda — «Hamma guruhim»). */
  staff?: boolean;
  /** Yuborilgan testda «Hozircha hech kim» yoʻq. */
  allowNobody?: boolean;
  saving?: boolean;
}

function useDoneButton({ options, whom, onDone, saving }: WhomProps) {
  const nobody = whom.kind === 'nobody';
  const count = w.done.replace('{n}', String(audienceCount(whom, options)));
  const text = nobody ? w.doneNobody : isEmpty(whom) ? w.pick : count;
  useMainButton({ text, onClick: onDone, disabled: !nobody && isEmpty(whom), loading: saving });
}

/** «Kimga» (T-535): bir nechta guruh, alohida oʻquvchilar yoki hozircha hech kim. */
export function WhomView(p: WhomProps) {
  const { options, whom, onChange } = p;
  const c = chosen(whom);
  useDoneButton(p);
  if (options.groups.length === 0) return <EmptyState title={w.noGroups} hint={w.noGroupsHint} />;
  const inGroup = (id: string) => options.students.filter((s) => s.groupIds.includes(id)).length;
  const picked = c.studentIds.length;
  return (
    <main className="flex flex-col gap-4 px-3.5 pt-3 pb-6">
      <h1 className="px-1 text-xl font-semibold text-text">{w.title}</h1>
      <Section title={w.groups}>
        {options.groups.length > 1 && (
          <CheckItem
            checked={allGroupsOn(whom, options)}
            title={p.staff ? w.allStaff : w.all}
            subtitle={w.allHint
              .replace('{g}', String(options.groups.length))
              .replace('{n}', String(options.students.length))}
            onToggle={() => onChange(toggleAll(whom, options))}
          />
        )}
        {options.groups.map((g) => (
          <CheckItem
            key={g.id}
            checked={c.groupIds.includes(g.id)}
            title={g.name}
            subtitle={students(inGroup(g.id))}
            after={g.role === 'assistant' && <StatusChip tone="muted">{w.assistant}</StatusChip>}
            onToggle={() => onChange(toggleGroup(whom, g.id))}
          />
        ))}
      </Section>
      <Section>
        <ListItem
          before={<UserRound className="size-5" aria-hidden />}
          title={w.students}
          subtitle={picked ? w.studentsPicked.replace('{n}', String(picked)) : w.studentsHint}
          chevron
          onClick={p.onStudents}
        />
      </Section>
      {p.allowNobody !== false && (
        <Section>
          <CheckItem
            checked={whom.kind === 'nobody'}
            title={w.nobody}
            subtitle={w.nobodyHint}
            onToggle={() =>
              onChange(
                whom.kind === 'nobody'
                  ? { kind: 'some', groupIds: [], studentIds: [] }
                  : { kind: 'nobody' },
              )
            }
          />
        </Section>
      )}
    </main>
  );
}

/** Uzun roʻyxat (Direktorda butun markaz) telefonda sekinlashmasin — qolgani qidiruv bilan. */
const MAX_ROWS = 100;

/** «Tanlangan oʻquvchilar»: ism boʻyicha belgilash; guruhi tanlangani — belgilangan va oʻzgarmaydi. */
export function PickStudentsView({ options, whom, onChange, onDone }: Props) {
  const [q, setQ] = useState('');
  const c = chosen(whom);
  const groupName = new Map(options.groups.map((g) => [g.id, g.name]));
  const needle = normalizeUz(q);
  const found = options.students.filter((s) => normalizeUz(s.fullName).includes(needle));
  const rest = found.length - MAX_ROWS;
  useMainButton({
    text: isEmpty(whom)
      ? w.doneNobody
      : w.done.replace('{n}', String(audienceCount(whom, options))),
    onClick: onDone,
  });
  return (
    <main className="flex flex-col gap-3 px-3.5 pt-3 pb-6">
      <h1 className="px-1 text-xl font-semibold text-text">{w.students}</h1>
      <SearchField value={q} placeholder={w.search} clearLabel={w.clear} onChange={setQ} />
      {found.length === 0 && <p className="px-4 py-6 text-center text-text-muted">{w.notFound}</p>}
      {found.length > 0 && (
        <Section footer={rest > 0 && w.moreRows.replace('{n}', String(rest))}>
          {found.slice(0, MAX_ROWS).map((s) => {
            const via = s.groupIds.find((g) => c.groupIds.includes(g));
            const names = s.groupIds.flatMap((g) => groupName.get(g) ?? []).join(', ');
            return (
              <CheckItem
                key={s.id}
                checked={via !== undefined || c.studentIds.includes(s.id)}
                disabled={via !== undefined}
                title={s.fullName}
                subtitle={via ? w.viaGroup.replace('{group}', groupName.get(via) ?? '') : names}
                onToggle={() => onChange(toggleStudent(whom, s.id))}
              />
            );
          })}
        </Section>
      )}
    </main>
  );
}

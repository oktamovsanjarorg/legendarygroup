import type { RosterItem } from '@lg/contracts';
import { compareUz, miniappMessages as t } from '@lg/i18n';
import { ListItem, Section, Segmented } from '@lg/ui-tg';
import { useState } from 'react';
import { EmptyRow } from './form-kit.js';
import type { StudentHit } from './search.js';
import { MANY_ABSENT, StudentTags } from './student-tags.js';

const c = t.staffGroups;

export type RosterFilter = 'all' | 'debt' | 'absent';
const FILTERS = ['all', 'debt', 'absent'] as const satisfies readonly RosterFilter[];

/** Bo'lim sharti — faqat mavjud teglardan (qarz, oy davomati); yangi hisob yo'q. */
const PICK: Record<RosterFilter, (hit: StudentHit | undefined) => boolean> = {
  all: () => true,
  debt: (h) => h !== undefined && h.debt > 0n,
  absent: (h) => (h?.month?.absent ?? 0) >= MANY_ABSENT,
};

const rosterLine = (s: RosterItem, hit?: StudentHit) =>
  [c.states[s.state], hit?.phone].filter(Boolean).join(' · ') || undefined;

function Row(p: { s: RosterItem; hit: StudentHit | undefined; onStudent: (id: string) => void }) {
  return (
    <ListItem
      title={<span className="font-semibold">{p.s.fullName}</span>}
      subtitle={rosterLine(p.s, p.hit)}
      meta={p.hit ? <StudentTags s={p.hit} /> : undefined}
      chevron
      onClick={() => p.onStudent(p.s.studentId)}
    />
  );
}

export interface RosterProps {
  roster: readonly RosterItem[];
  /** T-230: oʻquvchi teglari; yuklanmagan boʻlsa — teglarsiz va boʻlimlarsiz. */
  tags?: ReadonlyMap<string, StudentHit> | undefined;
  maxStudents: number;
  onStudent: (id: string) => void;
}

/**
 * Guruh oʻquvchilari: ism A–Z; «Hammasi · Qarzdor · Koʻp qoldirgan» (soni bilan) — qarzdorlardan
 * soʻrash yoki qoldirganlar bilan gaplashish uchun roʻyxat bir bosishda ajraladi.
 */
export function Roster(p: RosterProps) {
  const [filter, setFilter] = useState<RosterFilter>('all');
  const list = p.roster
    .filter((s) => s.state !== 'ended')
    .sort((a, b) => compareUz(a.fullName, b.fullName));
  const hit = (s: RosterItem) => p.tags?.get(s.studentId);
  const count = (f: RosterFilter) => list.filter((s) => PICK[f](hit(s))).length;
  const shown = list.filter((s) => PICK[filter](hit(s)));
  const filled = c.filled
    .replace('{n}', String(list.length))
    .replace('{max}', String(p.maxStudents));
  return (
    <>
      {p.tags && list.length > 0 && (
        <Segmented<RosterFilter>
          label={c.rosterLabel}
          value={filter}
          options={FILTERS.map((v) => ({ value: v, label: `${c.roster[v]} ${count(v)}` }))}
          onChange={setFilter}
        />
      )}
      <Section title={`${c.students} · ${filled}`}>
        {shown.length === 0 && <EmptyRow text={c.rosterEmpty[filter]} />}
        {shown.map((s) => (
          <Row key={s.enrollmentId} s={s} hit={hit(s)} onStudent={p.onStudent} />
        ))}
      </Section>
    </>
  );
}

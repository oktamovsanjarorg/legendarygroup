import { miniappMessages as t } from '@lg/i18n';
import { DeskAction, DeskFilters, DeskHeader, DeskPage } from '@lg/ui-tg';
import type { GroupMonth } from '../../data/group-month.js';
import { MarkLegend } from '../common/roster-note.js';
import { RosterTable, type RosterTableRow } from '../common/roster-table.js';
import { type GroupViewProps, groupActions } from './group.js';

const TONES = {
  journal: 'blue',
  tests: 'teal',
  oral: 'violet',
  codes: 'indigo',
  announce: 'amber',
} as const;

export type GroupDeskProps = GroupViewProps & {
  marks: GroupMonth | undefined;
  today: string;
  /** Botda yoʻqlar; hali yuklanmagan — `undefined`. */
  noBot: ReadonlySet<string> | undefined;
};

/** MT-05 kompyuterda: xodimdagi jadval, qarz ustunisiz. */
export function GroupDeskView(p: GroupDeskProps) {
  const rows = p.students.map((s): RosterTableRow => ({
    id: s.id,
    name: s.name,
    month: p.marks?.of(s.id),
    bot: p.noBot ? !p.noBot.has(s.id) : undefined,
    lastGrade: s.lastGrade,
  }));
  return (
    <DeskPage>
      <DeskHeader
        title={p.group.name}
        sub={`${p.group.courseName} · ${t.groups.students.replace('{n}', String(p.students.length))}`}
      >
        {groupActions(p).map((a) => (
          <DeskAction
            key={a.key}
            icon={a.icon}
            tone={TONES[a.key as keyof typeof TONES] ?? 'violet'}
            label={a.label}
            onClick={a.onClick}
          />
        ))}
      </DeskHeader>
      {p.marks && p.marks.days.length > 0 && (
        <DeskFilters>
          <MarkLegend />
        </DeskFilters>
      )}
      <RosterTable
        days={p.marks?.days ?? []}
        today={p.today}
        debt={false}
        grade={p.students.some((s) => s.lastGrade)}
        rows={rows}
        onStudent={(id) => {
          const student = p.students.find((s) => s.id === id);
          if (student) p.onStudent(student);
        }}
        emptyText={t.attendance.empty}
      />
    </DeskPage>
  );
}

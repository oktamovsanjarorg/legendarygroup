import { miniappMessages as t } from '@lg/i18n';
import { EmptyState, ListItem, Section, StatusChip } from '@lg/ui-tg';
import { BookOpenCheck, FileSpreadsheet, Hash, Megaphone } from 'lucide-react';
import { attendanceTone } from '../../data/results-format.js';
import type { TeacherGroup } from './groups.js';

export interface GroupStudent {
  id: string;
  name: string;
  /** Davomat foizi (butun son). */
  attendanceRate: number;
  lastGrade?: string;
}

interface Props {
  group: TeacherGroup;
  students: readonly GroupStudent[];
  onStudent: (s: GroupStudent) => void;
  onTests: () => void;
  /** T-214: jurnal — davomat, uyga vazifa, testlar; PDF/Excel. */
  onJournal?: () => void;
  /** MT-05a Oʻquvchi kodlari (T-128). */
  onCodes?: () => void;
  /** Faqat asosiy ustozda (MT-10). */
  onAnnounce?: () => void;
}

/** Davomat rangi — «Natijalar» va PDF bilan bir xil chegara (`RESULTS_TONES`). */
const rateTone = (n: number) => {
  const tone = attendanceTone(n);
  return tone === 'default' ? 'muted' : tone;
};

/** Guruh amallari: jurnal, testlar, kodlar, e'lon. */
function GroupActions({ group, onJournal, onTests, onCodes, onAnnounce }: Props) {
  return (
    <Section>
      {onJournal && (
        <ListItem
          before={<BookOpenCheck className="size-5" aria-hidden />}
          title={t.groups.journal}
          chevron
          onClick={onJournal}
        />
      )}
      <ListItem
        before={<FileSpreadsheet className="size-5" aria-hidden />}
        title={t.groups.tests}
        chevron
        onClick={onTests}
      />
      {onCodes && (
        <ListItem
          before={<Hash className="size-5" aria-hidden />}
          title={t.groups.codes}
          chevron
          onClick={onCodes}
        />
      )}
      {group.role === 'main' && onAnnounce && (
        <ListItem
          before={<Megaphone className="size-5" aria-hidden />}
          title={t.groups.announce}
          chevron
          onClick={onAnnounce}
        />
      )}
    </Section>
  );
}

/** MT-05 Guruh: o'quvchilar (davomat %, oxirgi baho), testlar, e'lon (main). */
export function GroupView(p: Props) {
  const { group, students, onStudent } = p;
  return (
    <main className="flex flex-col gap-4 p-2 pt-3">
      <header className="px-2">
        <h1 className="text-xl font-semibold text-text">{group.name}</h1>
        <p className="text-sm text-text-muted">{group.courseName}</p>
      </header>
      <GroupActions {...p} />
      {students.length === 0 ? (
        <EmptyState title={t.attendance.empty} hint={t.attendance.emptyHint} />
      ) : (
        <Section title={`${t.groups.studentsSection} · ${students.length}`}>
          {students.map((s) => (
            <ListItem
              key={s.id}
              title={s.name}
              subtitle={s.lastGrade ? t.groups.lastGrade.replace('{g}', s.lastGrade) : undefined}
              after={
                <StatusChip tone={rateTone(s.attendanceRate)}>
                  {t.groups.attendanceRate.replace('{n}', String(s.attendanceRate))}
                </StatusChip>
              }
              chevron
              onClick={() => onStudent(s)}
            />
          ))}
        </Section>
      )}
    </main>
  );
}

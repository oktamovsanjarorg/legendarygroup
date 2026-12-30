import { miniappMessages as t } from '@lg/i18n';
import { EmptyState, ListItem, Section, StatusChip } from '@lg/ui-tg';
import {
  BookOpenCheck,
  FileSpreadsheet,
  Hash,
  type LucideIcon,
  Megaphone,
  MessageCircleQuestion,
} from 'lucide-react';
import { attendanceTone } from '../../data/results-format.js';
import type { TeacherGroup } from './groups.js';

export interface GroupStudent {
  id: string;
  name: string;
  /** Davomat foizi (butun son). */
  attendanceRate: number;
  lastGrade?: string;
}

export interface GroupViewProps {
  group: TeacherGroup;
  students: readonly GroupStudent[];
  onStudent: (s: GroupStudent) => void;
  onTests: () => void;
  /** T-319 Savol-javob: mavzu va «Oʻtdi / Oʻtmadi». */
  onOral?: () => void;
  /** T-214: jurnal — davomat, uyga vazifa, testlar; PDF/Excel. */
  onJournal?: () => void;
  /** MT-05a Oʻquvchi kodlari (T-128). */
  onCodes?: () => void;
  /** T-558: guruh havolasi va QR. */
  invite?: Action;
  /** Faqat asosiy ustozda (MT-10). */
  onAnnounce?: () => void;
}

/** Davomat rangi — «Natijalar» va PDF bilan bir xil chegara (`RESULTS_TONES`). */
const rateTone = (n: number) => {
  const tone = attendanceTone(n);
  return tone === 'default' ? 'muted' : tone;
};

type Action = { key: string; label: string; icon: LucideIcon; onClick: () => void };

/** Guruh amallari — telefonda ixcham qatorda, kompyuterda sarlavha yonida. */
export function groupActions(p: GroupViewProps): Action[] {
  const { group, onJournal, onTests, onOral, onCodes, onAnnounce, invite } = p;
  return [
    ...(onJournal
      ? [{ key: 'journal', label: t.groups.journal, icon: BookOpenCheck, onClick: onJournal }]
      : []),
    { key: 'tests', label: t.groups.tests, icon: FileSpreadsheet, onClick: onTests },
    ...(onOral
      ? [{ key: 'oral', label: t.oral.groupAction, icon: MessageCircleQuestion, onClick: onOral }]
      : []),
    ...(onCodes ? [{ key: 'codes', label: t.groups.codes, icon: Hash, onClick: onCodes }] : []),
    ...(invite ? [invite] : []),
    ...(group.role === 'main' && onAnnounce
      ? [{ key: 'announce', label: t.groups.announce, icon: Megaphone, onClick: onAnnounce }]
      : []),
  ];
}

/** T-218: guruh amallari ixcham qatorda — jurnal, testlar, kodlar, e'lon. */
function GroupActions(p: GroupViewProps) {
  const items = groupActions(p);
  return (
    <div className="flex flex-wrap gap-2 px-1">
      {items.map(({ key, label, icon: Icon, onClick }) => (
        <button
          key={key}
          type="button"
          onClick={onClick}
          className="flex h-9 items-center gap-1.5 rounded-full border border-border bg-bg px-3 text-sm font-medium text-text transition-colors hover:bg-surface active:bg-surface"
        >
          <Icon className="size-4 text-primary" aria-hidden />
          {label}
        </button>
      ))}
    </div>
  );
}

/** MT-05 Guruh: o'quvchilar (davomat %, oxirgi baho), testlar, e'lon (main). */
export function GroupView(p: GroupViewProps) {
  const { group, students, onStudent } = p;
  return (
    <main className="flex flex-col gap-4 px-3.5 pt-3 pb-3">
      <header className="px-1">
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

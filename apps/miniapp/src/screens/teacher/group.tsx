import { miniappMessages as t } from '@lg/i18n';
import {
  Avatar,
  EmptyState,
  ListItem,
  type QuickAction,
  QuickActions,
  Section,
  ToneIcon,
} from '@lg/ui-tg';
import {
  BookOpenCheck,
  ChartNoAxesColumn,
  ClipboardCheck,
  FileSpreadsheet,
  Hash,
  type LucideIcon,
  Megaphone,
  MessageCircleQuestion,
} from 'lucide-react';
import type { HomeLesson } from '../../data/home-lessons.js';
import { Today } from '../staff/group-view.js';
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
  /** «Se Pa Sh, 09:00». */
  schedule?: string | undefined;
  /** Bugungi dars (yoʻq boʻlsa karta chiqmaydi). */
  now?: HomeLesson | undefined;
  onNow?: (lessonId: string) => void;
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

type Action = { key: string; label: string; icon: LucideIcon; onClick: () => void };

/** Guruh amallari — kompyuterda sarlavha yonida (telefonda — plitkalar). */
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

/** Toʻrt asosiy ish yonma-yon; eʼlon — faqat asosiy ustozda. */
function tiles({ group, onJournal, onTests, onCodes, onAnnounce }: GroupViewProps): QuickAction[] {
  const items: QuickAction[] = [
    { key: 'tests', label: t.groups.tests, icon: ClipboardCheck, tone: 'violet', onClick: onTests },
  ];
  if (group.role === 'main' && onAnnounce) {
    const label = t.groups.tileAnnounce;
    items.push({ key: 'announce', label, icon: Megaphone, tone: 'amber', onClick: onAnnounce });
  }
  if (onJournal) {
    const label = t.groups.tileResults;
    items.push({
      key: 'journal',
      label,
      icon: ChartNoAxesColumn,
      tone: 'teal',
      onClick: onJournal,
    });
  }
  if (onCodes) {
    const label = t.groups.tileCodes;
    items.push({ key: 'codes', label, icon: Hash, tone: 'blue', onClick: onCodes });
  }
  return items;
}

/** Kamroq ishlatiladiganlari roʻyxat ostida: savol-javob va guruhga taklif. */
function More({ onOral, invite }: GroupViewProps) {
  if (!onOral && !invite) return null;
  return (
    <Section>
      {onOral && (
        <ListItem
          before={<ToneIcon icon={MessageCircleQuestion} tone="teal" />}
          title={t.oral.groupAction}
          chevron
          onClick={onOral}
        />
      )}
      {invite && (
        <ListItem
          before={<ToneIcon icon={invite.icon} tone="violet" />}
          title={invite.label}
          chevron
          onClick={invite.onClick}
        />
      )}
    </Section>
  );
}

function headLine({ group, students, schedule }: GroupViewProps): string {
  return [t.groups.students.replace('{n}', String(students.length)), schedule || group.courseName]
    .filter(Boolean)
    .join(' · ');
}

/** MT-05 Guruh: bugungi dars, toʻrt ish va oʻquvchilar davomati bilan. */
export function GroupView(p: GroupViewProps) {
  const { group, students, onStudent } = p;
  return (
    <main className="flex flex-col gap-4 px-3.5 pt-3 pb-3">
      <header className="px-1">
        <h1 className="text-2xl font-bold text-text">{group.name}</h1>
        <p className="text-sm text-text-muted">{headLine(p)}</p>
      </header>
      <Today now={p.now} onNow={(id) => p.onNow?.(id)} />
      <QuickActions oneRow items={tiles(p)} fill />
      {students.length === 0 ? (
        <EmptyState title={t.attendance.empty} hint={t.attendance.emptyHint} />
      ) : (
        <Section title={t.groups.studentsSection} note={t.groups.byAttendance}>
          {students.map((s) => (
            <ListItem
              key={s.id}
              before={<Avatar name={s.name} />}
              title={s.name}
              after={<span className="font-bold text-text tabular-nums">{s.attendanceRate}%</span>}
              onClick={() => onStudent(s)}
            />
          ))}
        </Section>
      )}
      <More {...p} />
    </main>
  );
}

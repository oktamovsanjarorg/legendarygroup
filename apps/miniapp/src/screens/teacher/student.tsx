import { formatDateShort, miniappMessages as t } from '@lg/i18n';
import { type AttendanceMark, ListItem, Section, StatusChip } from '@lg/ui-tg';
import { EyeOff, Users } from 'lucide-react';
import { AbsenceNote } from '../common/absence-note.js';
import { Actions, Dots, Stats } from './student-parts.js';

export interface StudentGrade {
  id: string;
  date: Date;
  kind: 'homework' | 'activity';
  value: string;
}

export interface StudentComment {
  id: string;
  date: Date;
  text: string;
  visibility: 'parent' | 'internal';
}

export interface StudentProfile {
  name: string;
  groupName: string;
  month: {
    title: string;
    offset: number;
    daysInMonth: number;
    marks: Record<number, AttendanceMark['kind']>;
  };
  /** BR-31a: shu oyda kelmagan darslari va sababi, yangisi tepada. */
  absences: readonly { id: string; date: Date; reason: string }[];
  grades: readonly StudentGrade[];
  comments: readonly StudentComment[];
}

/** Yuqoridagi kataklar: joriy oy natijalari va guruhdagi oʻrni. */
export interface StudentStats {
  attendancePct: number | null;
  came: number;
  marked: number;
  homeworkPct: number | null;
  testPct: number | null;
  /** Reyting maʼlumoti boʻlmasa — `null`. */
  rank: { place: number; of: number } | null;
}

interface Props {
  profile: StudentProfile;
  /** Izoh — faqat asosiy ustoz (Q-62). */
  canComment: boolean;
  onAddComment: () => void;
  /** T-214: to'liq hisobot (darsma-dars, testlar, PDF/Excel). */
  onReport?: () => void;
  /** T-222: ota-onani havola bilan taklif qilish (telefon koʻrinmaydi — Q-63). */
  onInvite?: () => void;
  /** T-554: ustozning oʻz titul kodi. */
  code?: number | null | undefined;
  stats?: StudentStats | undefined;
}

/** BR-31a: shu oyda kelmagan darslari va sababi. */
function Absences({ items }: { items: StudentProfile['absences'] }) {
  if (items.length === 0) return null;
  return (
    <Section title={t.student.absences}>
      {items.map((a) => (
        <ListItem
          key={a.id}
          title={formatDateShort(a.date)}
          meta={<AbsenceNote text={a.reason} />}
        />
      ))}
    </Section>
  );
}

function Comments({ items }: { items: readonly StudentComment[] }) {
  return (
    <Section title={t.student.comments}>
      {items.length === 0 ? (
        <ListItem title={<span className="text-text-muted">{t.student.noComments}</span>} />
      ) : (
        items.map((c) => (
          <li key={c.id} className="flex flex-col gap-1.5 px-3.5 py-3">
            <p className="text-base text-text">{c.text}</p>
            <span className="flex items-center gap-2 text-sm text-text-muted">
              {formatDateShort(c.date)}
              <VisibilityChip visibility={c.visibility} />
            </span>
          </li>
        ))
      )}
    </Section>
  );
}

/** MT-06 O'quvchi profili: to'rt son, davomat, ishlar, baholar, izohlar. Telefon yo'q (Q-63). */
export function StudentView(p: Props) {
  const { profile } = p;
  const code = p.code ? t.student.titulCode.replace('{code}', String(p.code)) : null;
  return (
    <main className="flex flex-col gap-4 px-3.5 pt-3 pb-6 desk:@container">
      <header className="px-1">
        <h1 className="text-2xl font-bold text-text">{profile.name}</h1>
        <p className="text-sm text-text-muted">
          {[profile.groupName, code].filter(Boolean).join(' · ')}
        </p>
      </header>
      {p.stats && <Stats stats={p.stats} />}
      <div className="flex flex-col gap-4 @xl:grid @xl:grid-cols-2 @xl:items-start @xl:gap-5">
        <div className="flex min-w-0 flex-col gap-4 desk:gap-5">
          <Dots month={profile.month} />
          <Actions {...p} />
          <Absences items={profile.absences} />
        </div>
        <div className="flex min-w-0 flex-col gap-4 desk:gap-5">
          <Section title={t.student.grades}>
            {profile.grades.length === 0 ? (
              <ListItem title={<span className="text-text-muted">{t.student.noGrades}</span>} />
            ) : (
              profile.grades.map((g) => (
                <ListItem
                  key={g.id}
                  title={t.student.gradeKinds[g.kind]}
                  subtitle={formatDateShort(g.date)}
                  after={
                    <span className="text-lg font-semibold tabular-nums text-text">{g.value}</span>
                  }
                />
              ))
            )}
          </Section>
          <Comments items={profile.comments} />
        </div>
      </div>
    </main>
  );
}

export function VisibilityChip({ visibility }: { visibility: StudentComment['visibility'] }) {
  return visibility === 'parent' ? (
    <StatusChip tone="info" icon={<Users className="size-3.5" aria-hidden />}>
      {t.student.visibleToParent}
    </StatusChip>
  ) : (
    <StatusChip tone="muted" icon={<EyeOff className="size-3.5" aria-hidden />}>
      {t.student.internal}
    </StatusChip>
  );
}

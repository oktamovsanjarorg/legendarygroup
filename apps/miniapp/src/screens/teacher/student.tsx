import { formatDateShort, miniappMessages as t } from '@lg/i18n';
import {
  AttendanceCalendar,
  type AttendanceMark,
  ListItem,
  Section,
  StatusChip,
  useMainButton,
} from '@lg/ui-tg';
import { EyeOff, Users } from 'lucide-react';
import type { ReactNode } from 'react';
import { AbsenceNote } from '../common/absence-note.js';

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

interface Props {
  profile: StudentProfile;
  /** Izoh — faqat asosiy ustoz (Q-62). */
  canComment: boolean;
  onAddComment: () => void;
  /** T-214: to'liq hisobot (darsma-dars, testlar, PDF/Excel). */
  onReport?: () => void;
  /** T-222: ota-onani havola bilan taklif qilish (telefon koʻrinmaydi — Q-63). */
  invite?: ReactNode;
  /** T-554: ustozning oʻz titul kodi. */
  titul?: ReactNode;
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

/** MT-06 O'quvchi profili: davomat kalendari, baholar, izohlar. Ota-ona telefoni yo'q (Q-63). */
export function StudentView({ profile, canComment, onAddComment, onReport, invite, titul }: Props) {
  useMainButton({ text: t.student.addComment, onClick: onAddComment, visible: canComment });
  return (
    <main className="flex flex-col gap-4 px-3.5 pt-3 pb-6 desk:@container">
      <header className="px-1">
        <h1 className="text-xl font-semibold text-text">{profile.name}</h1>
        <p className="text-sm text-text-muted">{profile.groupName}</p>
      </header>
      <div className="flex flex-col gap-4 @xl:grid @xl:grid-cols-2 @xl:items-start @xl:gap-5">
        <div className="flex min-w-0 flex-col gap-4 desk:gap-5">
          {onReport && (
            <Section>
              <ListItem title={t.student.report} chevron onClick={onReport} />
            </Section>
          )}
          {titul}
          {invite}
          <section className="flex flex-col gap-1.5">
            <h2 className="px-1 text-[15px] font-semibold text-text-muted">
              {t.student.attendance} · {profile.month.title}
            </h2>
            <AttendanceCalendar {...profile.month} />
          </section>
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

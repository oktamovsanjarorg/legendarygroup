import type { LessonDto } from '@lg/contracts';
import { formatTime, formatYmd, miniappMessages as t } from '@lg/i18n';
import { ListItem, Section } from '@lg/ui-tg';
import {
  CalendarClock,
  CalendarDays,
  CalendarX,
  CheckCircle2,
  Clock4,
  FileText,
  XCircle,
} from 'lucide-react';
import type { ReactNode } from 'react';
import type { StudentWeek } from '../../data/student-panel.js';
import { AbsenceButton } from '../common/absence-button.js';
import type { ChildToday } from '../guardian/home.js';

interface Props {
  studentName: string;
  todayStatus: ChildToday;
  todayLessons: readonly LessonDto[];
  nextLesson?: LessonDto;
  /** 39-band: «Jadval» qisqa statistikasi shu yerda. */
  week?: StudentWeek;
  onSchedule?: () => void;
  /** T-263: tepada — ochiq testlar. */
  tests?: ReactNode;
  /** T-263: oxirgi natija (darslardan keyin). */
  lastResult?: ReactNode;
  /** FR-ATT-7: «Darsga kelolmayman» (M-STU-09). */
  onAbsence?: () => void;
}

const sp = t.studentPanel;

/** 39-band: bu hafta darslari, keyingi darslar va «Haftani koʻrish» (T-263). */
function WeekSection({ week, onSchedule }: { week: StudentWeek; onSchedule?: () => void }) {
  return (
    <Section title={sp.weekTitle}>
      <li className="flex items-baseline justify-between gap-3 border-b border-border px-3.5 py-3">
        <span className="text-lg font-semibold text-text">
          {sp.weekLessons.replace('{n}', String(week.total))}
        </span>
        <span className="text-base text-text-muted">
          {sp.weekLeft.replace('{n}', String(week.left))}
        </span>
      </li>
      {week.upcoming.map((l) => (
        <ListItem
          key={l.id}
          title={`${formatYmd(l.date)}, ${l.startTime}`}
          subtitle={`${l.group.name}${l.room ? ` · ${l.room.name}` : ''}`}
        />
      ))}
      {onSchedule && (
        <ListItem
          before={<CalendarDays className="size-5" aria-hidden />}
          title={sp.fullSchedule}
          chevron
          onClick={onSchedule}
        />
      )}
    </Section>
  );
}

const TODAY_ICONS: Record<ChildToday['kind'], { icon: ReactNode; tone: string }> = {
  present: {
    icon: <CheckCircle2 className="size-7" aria-hidden />,
    tone: 'bg-success-bg text-success',
  },
  absent: {
    icon: <XCircle className="size-7" aria-hidden />,
    tone: 'bg-danger-bg text-danger',
  },
  late: {
    icon: <Clock4 className="size-7" aria-hidden />,
    tone: 'bg-warning-bg text-warning',
  },
  excused: {
    icon: <FileText className="size-7" aria-hidden />,
    tone: 'bg-surface-alt text-text-muted',
  },
  pending: {
    icon: <CalendarClock className="size-7" aria-hidden />,
    tone: 'bg-bg text-text',
  },
  none: {
    icon: <CalendarClock className="size-7" aria-hidden />,
    tone: 'bg-bg text-text-muted',
  },
};

function todayText(s: ChildToday): string {
  switch (s.kind) {
    case 'present':
      return t.childHome.todayCame;
    case 'absent':
      return t.childHome.todayAbsent;
    case 'late':
      return t.childHome.todayLate.replace('{n}', String(s.minutes));
    case 'excused':
      return t.childHome.todayExcused;
    case 'pending':
      return t.childHome.todayPending.replace('{time}', formatTime(s.at));
    case 'none':
      return t.childHome.todayNoLesson;
  }
}

/**
 * M-STU-01 Oʻquvchi bosh ekrani (T-126, T-263 §B2): ochiq testlar, bugungi holat va darslar,
 * oxirgi natija, hafta; «💬 Ustozga yozish» — sahifada.
 */
export function StudentTodayView(p: Props) {
  const { studentName, todayStatus, todayLessons, nextLesson } = p;
  const currentStatus = TODAY_ICONS[todayStatus.kind];

  return (
    <main className="flex flex-col gap-4 px-3.5 pt-3 pb-6">
      <h1 className="px-1 text-2xl font-bold text-text">
        {t.studentPanel.todayTitle}, {studentName}
      </h1>

      {p.tests}

      <div className={`flex items-center gap-3 rounded-xl p-4 ${currentStatus.tone}`}>
        {currentStatus.icon}
        <span className="text-lg font-semibold">{todayText(todayStatus)}</span>
      </div>
      {p.onAbsence && <AbsenceButton label={t.absence.titleSelf} onClick={p.onAbsence} />}

      {todayLessons.length === 0 ? (
        <div className="flex flex-col items-center gap-2 py-8 text-text-muted">
          <CalendarX className="size-8" aria-hidden />
          <p className="text-base font-medium">{t.studentPanel.noLessonsToday}</p>
          <p className="text-sm">{t.studentPanel.noLessonsTodayHint}</p>
        </div>
      ) : (
        <Section title={t.studentPanel.todayLessons}>
          {todayLessons.map((l) => (
            <ListItem
              key={l.id}
              before={
                <span className="flex w-14 flex-col text-sm tabular-nums">
                  <span className="font-semibold text-text">{l.startTime}</span>
                  <span className="text-text-muted">{l.endTime}</span>
                </span>
              }
              title={l.group.name}
              subtitle={`${l.room ? `${t.studentPanel.room}: ${l.room.name}` : ''}${l.teacher ? ` · ${l.teacher.name}` : ''}`}
            />
          ))}
        </Section>
      )}

      {nextLesson && todayLessons.length === 0 && !p.week && (
        <Section title={t.childHome.nextLesson}>
          <ListItem
            title={nextLesson.group.name}
            subtitle={`${formatYmd(nextLesson.date)}, ${nextLesson.startTime} · ${nextLesson.room?.name ?? ''}`}
          />
        </Section>
      )}
      {p.lastResult}
      {p.week && <WeekSection week={p.week} onSchedule={p.onSchedule} />}
    </main>
  );
}

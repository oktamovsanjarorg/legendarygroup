import { miniappMessages as t } from '@lg/i18n';
import { LessonRow, RowButton, Section } from '@lg/ui-tg';
import type { ReactNode } from 'react';
import type { TeacherLesson } from '../../data/teacher-day.js';
import { useDeskList } from '../../desk/pane.js';
import { dayLabel, dayName } from '../staff/calendar-week.js';

const d = t.teacherDay;
const h = t.staffHome;

export interface TeacherAttendanceProps {
  /** Bugun va oldingi kunlarda belgilanmagan darslar soni; `undefined` — hali kelmadi. */
  waiting: number | undefined;
  week: ReactNode;
  list: ReactNode;
  /** Oldingi kunlardan qolganlari. */
  old: readonly TeacherLesson[];
  onMark: (lessonId: string) => void;
  /** Kompyuterda oʻngda ochiq turgan dars. */
  openId?: string | undefined;
}

/** MT-17 Davomat (T-557): kun tanlanadi, dars belgilanadi; qolib ketganlari ostida. */
export function TeacherAttendanceView({
  waiting,
  week,
  list,
  old,
  onMark,
  openId,
}: TeacherAttendanceProps) {
  const desk = useDeskList();
  return (
    <main className="flex flex-col gap-3.5 px-3.5 pt-3 pb-3">
      <header className="px-1">
        <h1 className="text-2xl font-bold text-text">{d.title}</h1>
        <p className="min-h-[1.5em] text-[15px] text-text-muted">
          {waiting !== undefined &&
            (waiting > 0 ? d.waiting.replace('{n}', String(waiting)) : d.allDone)}
        </p>
      </header>
      {/* Kompyuterda butun enda: hafta va kun darslari chapda, qolib ketganlari oʻngda. */}
      <div className={desk ? 'grid grid-cols-2 items-start gap-5' : 'contents'}>
        <div className={desk ? 'flex min-w-0 flex-col gap-3.5' : 'contents'}>
          {week}
          {list}
        </div>
        {old.length > 0 && (
          <Section title={d.old}>
            {old.map((l) => (
              <LessonRow
                key={l.id}
                start={l.start}
                end={l.end}
                title={l.group}
                subtitle={`${dayName(l.date)}, ${dayLabel(l.date)}`}
                tone="attention"
                after={
                  <RowButton
                    label={h.markLabel.replace('{group}', l.group).replace('{time}', l.start)}
                    onClick={() => onMark(l.id)}
                  >
                    {h.mark}
                  </RowButton>
                }
                onClick={() => onMark(l.id)}
                selected={l.id === openId}
              />
            ))}
          </Section>
        )}
      </div>
    </main>
  );
}

import { formatTime, miniappMessages as t } from '@lg/i18n';

export interface LessonInfo {
  id: string;
  groupName: string;
  courseName: string;
  startsAt: Date;
  endsAt: Date;
  room: string;
  /** Asosiy ustoz o'rniga dars (o'rinbosar). */
  substitute?: boolean;
}

/** Dars sarlavhasi (MT-02): guruh, vaqti va xonasi. Kuni — ostidagi sana qatorida (T-566). */
export function LessonHeader({ lesson }: { lesson: LessonInfo }) {
  const line = [
    `${formatTime(lesson.startsAt)}–${formatTime(lesson.endsAt)}`,
    lesson.room,
    lesson.substitute && t.teacherHome.substitute,
  ];
  return (
    <header className="flex flex-col gap-0.5 px-1">
      <h1 className="text-2xl leading-tight font-bold tracking-tight break-words text-text">
        {lesson.groupName}
      </h1>
      <p className="text-[15px] text-text-muted tabular-nums">{line.filter(Boolean).join(' · ')}</p>
    </header>
  );
}

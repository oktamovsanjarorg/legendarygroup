import type {
  AttendanceStatus,
  LessonDto,
  StudentCurrentLesson,
  StudentMonth,
} from '@lg/contracts';

export interface Mark {
  status: AttendanceStatus;
  markedAt: Date;
}

export interface StudentMonthInput {
  studentId: string;
  month: string;
  /** Toshkent kuni va devor vaqti (`HH:MM`). */
  today: string;
  nowHm: string;
  /** Oʻquvchi yozilgan kunlardagi darslar (oy + yaqin kelajak). */
  lessons: readonly LessonDto[];
  marks: ReadonlyMap<string, Mark>;
}

const byTime = (a: LessonDto, b: LessonDto) =>
  a.date.localeCompare(b.date) || a.startTime.localeCompare(b.startTime);
const hm = (t: string) => t.slice(0, 5);

function phaseOf(l: LessonDto, today: string, nowHm: string): StudentCurrentLesson['phase'] {
  if (l.date > today || nowHm < hm(l.startTime)) return 'before';
  return nowHm < hm(l.endTime) ? 'during' : 'after';
}

/** Bugun: ketayotgan → keyingi → oxirgi tugagan; bugun dars yoʻq — eng yaqin kelgusi dars. */
function pickCurrent(live: readonly LessonDto[], today: string, nowHm: string): LessonDto | null {
  const todays = live.filter((l) => l.date === today);
  return (
    todays.find((l) => phaseOf(l, today, nowHm) === 'during') ??
    todays.find((l) => phaseOf(l, today, nowHm) === 'before') ??
    todays.at(-1) ??
    live.find((l) => l.date > today) ??
    null
  );
}

/** R-02a (sof): nur tasmasi, «N darsdan M tasiga keldi» va tun bloki darsi. */
export function buildStudentMonth(i: StudentMonthInput): StudentMonth {
  const live = i.lessons.filter((l) => l.status !== 'cancelled').sort(byTime);
  const lessons = live
    .filter((l) => l.date.startsWith(i.month))
    .map((l) => ({
      lessonId: l.id,
      date: l.date,
      startTime: hm(l.startTime),
      light: i.marks.get(l.id)?.status ?? ('pending' as const),
    }));
  const marked = lessons.filter((l) => l.light !== 'pending');
  const cur = i.today.startsWith(i.month) ? pickCurrent(live, i.today, i.nowHm) : null;
  const mark = cur ? i.marks.get(cur.id) : undefined;
  return {
    studentId: i.studentId,
    month: i.month,
    lessons,
    held: marked.length,
    attended: marked.filter((l) => l.light === 'present' || l.light === 'late').length,
    current: cur && {
      lessonId: cur.id,
      date: cur.date,
      startTime: hm(cur.startTime),
      endTime: hm(cur.endTime),
      groupName: cur.group.name,
      roomName: cur.room?.name ?? null,
      teacherName: cur.teacher?.name ?? null,
      phase: phaseOf(cur, i.today, i.nowHm),
      status: mark?.status ?? null,
      markedAt: mark?.markedAt.toISOString() ?? null,
    },
  };
}

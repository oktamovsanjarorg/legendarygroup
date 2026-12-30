import type { GroupAttendance } from '@lg/contracts';
import type { MarkKind } from '@lg/ui-tg';

export interface MonthDay {
  id: string;
  /** `YYYY-MM-DD`. */
  date: string;
}

export interface StudentMonth {
  /** `days` tartibida. */
  marks: readonly MarkKind[];
  /** Kelgan (kech qolgani ham) / belgilangan, foizda; belgi yoʻq — `null`. */
  rate: number | null;
}

export interface GroupMonth {
  days: readonly MonthDay[];
  of: (studentId: string) => StudentMonth;
}

/** Guruhning shu oyi: bugungacha boʻlgan, bekor qilinmagan darslar va har oʻquvchining belgilari. */
export function groupMonth(g: GroupAttendance, today: string): GroupMonth {
  const days = g.lessons.filter((l) => !l.cancelled && l.date <= today);
  const marks = new Map(g.marks.map((m) => [`${m.lessonId}:${m.studentId}`, m.status]));
  return {
    days: days.map(({ id, date }) => ({ id, date })),
    of: (studentId) => {
      const own = days.map((d): MarkKind => marks.get(`${d.id}:${studentId}`) ?? 'none');
      const counted = own.filter((k) => k !== 'none');
      const came = counted.filter((k) => k === 'present' || k === 'late').length;
      return {
        marks: own,
        rate: counted.length > 0 ? Math.round((came / counted.length) * 100) : null,
      };
    },
  };
}

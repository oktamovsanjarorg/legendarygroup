import type { LessonDto } from '@lg/contracts';
import { useQuery } from '@tanstack/react-query';
import { useApi, useClock } from './deps.js';
import { familyLessons } from './family-lessons.js';
import type { AttendanceRow } from './guardian-map.js';
import { homeWeek } from './home-lessons.js';
import { weekDates } from './time.js';

/** Dars jadvali (M-STU-02, MG-10): tanlangan kun haftasi — darslar va davomat belgilari. */
export function useFamilySchedule(studentId: string | undefined, date: string) {
  const api = useApi();
  const clock = useClock();
  const days = weekDates(date);
  const range = `from=${days[0]}&to=${days[6]}`;
  return useQuery({
    queryKey: ['family', 'schedule', studentId, days[0]],
    enabled: studentId !== undefined,
    queryFn: async () => {
      const [lessons, attendance] = await Promise.all([
        api.request<LessonDto[]>(`/students/${studentId}/lessons?${range}`),
        api.request<AttendanceRow[]>(`/attendance/history?studentId=${studentId}&${range}`),
      ]);
      return { lessons, attendance };
    },
    select: (d) => ({
      days: homeWeek(date, d.lessons),
      lessons: familyLessons(d.lessons, d.attendance, clock.now()),
    }),
  });
}

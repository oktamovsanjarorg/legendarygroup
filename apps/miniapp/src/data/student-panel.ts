import type {
  LessonDto,
  StudentListRow,
  StudentProgressResponse,
  TestResultItem,
} from '@lg/contracts';
import { type QueryClient, useQuery } from '@tanstack/react-query';
import type { ApiClient } from '@lg/ui-core';
import { type AttendanceRow, childToday } from './guardian-map.js';
import { useApi, useClock } from './deps.js';
import { activeLessons, lessonInfo } from './teacher-map.js';
import { addDays, weekDates } from './time.js';
import type { StripDay } from '@lg/ui-tg';
import type { ChildToday } from '../screens/guardian/home.js';
import type { ScheduleLesson } from '../screens/teacher/schedule.js';
import { useStaffView } from '../session/staff-view.js';
import { viewedStudent } from './staff-view.js';

/** Oʻquvchida `group.view` yoʻq — kurs nomi dars kartasida koʻrsatilmaydi. */
const NO_COURSES: ReadonlyMap<string, string> = new Map();

/** Joriy oʻquvchi (server scope — faqat oʻzi); xodim koʻrish rejimida — tanlangan oʻquvchi. */
export function useCurrentStudent(enabled = true) {
  const api = useApi();
  const view = useStaffView().current;
  return useQuery({
    enabled,
    queryKey: studentKeys.me(view?.studentId ?? null),
    queryFn: async () => (view ? ((await viewedStudent(api, view)) ?? null) : fetchOwnStudent(api)),
  });
}

/** Kesh kalitlari — ekran va ochilishdagi oldindan yuklash (`prefetchStudentHome`) bir xil. */
export const studentKeys = {
  me: (viewed: string | null) => ['student', 'me', viewed] as const,
  today: (id: string | undefined, today: string) => ['student', 'today', id, today] as const,
};

/** Oʻquvchining oʻzi (server scope — faqat oʻzi). */
async function fetchOwnStudent(api: ApiClient): Promise<StudentListRow | null> {
  const res = await api.request<{ items: StudentListRow[] }>('/students?limit=1');
  return res.items[0] ?? null;
}

export interface StudentTodayData {
  todayStatus: ChildToday;
  todayLessons: LessonDto[];
  nextLesson?: LessonDto;
  /** 39-band: «Jadval»ning qisqa statistikasi — bu hafta darslari va keyingi 3 dars. */
  week: StudentWeek;
}

export interface StudentWeek {
  total: number;
  left: number;
  upcoming: LessonDto[];
}

/** Bu hafta (dushanba–yakshanba) darslari soni, qolgani va bugundan keyingi 3 ta dars. */
export function studentWeek(today: string, lessons: readonly LessonDto[]): StudentWeek {
  const days = weekDates(today);
  const active = activeLessons(lessons);
  const inWeek = active.filter((l) => days.includes(l.date));
  return {
    total: inWeek.length,
    left: inWeek.filter((l) => l.date >= today).length,
    upcoming: active.filter((l) => l.date > today).slice(0, 3),
  };
}

/** Bugungi darslar va davomat (M-STU-01). */
export function useStudentToday(id: string | undefined) {
  const api = useApi();
  const today = useClock().today();

  return useQuery({
    queryKey: studentKeys.today(id, today),
    enabled: Boolean(id),
    queryFn: () => fetchStudentToday(api, id ?? '', today),
  });
}

async function fetchStudentToday(
  api: ApiClient,
  id: string,
  today: string,
): Promise<StudentTodayData> {
  const [lessons, attendance] = await Promise.all([
    api.request<LessonDto[]>(
      `/students/${id}/lessons?from=${weekDates(today)[0] ?? today}&to=${addDays(today, 14)}`,
    ),
    api.request<AttendanceRow[]>(`/attendance/history?studentId=${id}&from=${today}&to=${today}`),
  ]);

  const todayLessons = lessons.filter((l) => l.date === today);
  const todayStatus = childToday(today, lessons, attendance);

  const futureLessons = lessons.filter((l) => l.date > today);
  const nextLesson = todayLessons.length > 0 ? todayLessons[0] : futureLessons[0];

  return { todayStatus, todayLessons, nextLesson, week: studentWeek(today, lessons) };
}

/**
 * Oʻquvchi bosh sahifasi maʼlumoti — token olingan zahoti, `/auth/me` bilan parallel: ekran
 * chizilganda soʻrovlar allaqachon yoʻlda yoki keshda (ochilishda 2 ta borib-kelish kam).
 * Xato jim: ekranning oʻz soʻrovi qayta urinadi va xatoni koʻrsatadi.
 */
export async function prefetchStudentHome(
  qc: QueryClient,
  api: ApiClient,
  today: string,
): Promise<void> {
  const me = await qc.fetchQuery({
    queryKey: studentKeys.me(null),
    queryFn: () => fetchOwnStudent(api),
  });
  if (!me) return;
  await qc.prefetchQuery({
    queryKey: studentKeys.today(me.id, today),
    queryFn: () => fetchStudentToday(api, me.id, today),
  });
}

/** Haftalik dars jadvali (M-STU-02): kunlar Toshkent sanasi (`l.date`) boʻyicha. */
export function useStudentSchedule(id: string | undefined, selectedDate: string) {
  const api = useApi();
  const days = weekDates(selectedDate);
  const from = days[0] ?? selectedDate;
  const to = days[days.length - 1] ?? selectedDate;

  return useQuery({
    queryKey: ['student', 'schedule', id, from],
    enabled: Boolean(id),
    queryFn: async () => {
      const lessons = activeLessons(
        await api.request<LessonDto[]>(`/students/${id}/lessons?from=${from}&to=${to}`),
      );
      const week: StripDay[] = days.map((date) => ({
        date,
        day: Number(date.slice(8, 10)),
        busy: lessons.some((l) => l.date === date),
      }));
      const byDay = (date: string): ScheduleLesson[] =>
        lessons.filter((l) => l.date === date).map((l) => lessonInfo(l, NO_COURSES));
      return { days: week, byDay };
    },
  });
}

/** Test natijalari va progress (M-STU-03). */
export function useStudentResults(id: string | undefined) {
  const api = useApi();
  return useQuery({
    queryKey: ['student', 'results', id],
    enabled: Boolean(id),
    queryFn: async () => {
      // Xato yutilmaydi — QueryView xato/ruxsat yoʻq holatini koʻrsatadi (5 holat)
      const [tests, progress] = await Promise.all([
        api.request<TestResultItem[]>(`/tests/student/${id}`),
        api.request<StudentProgressResponse>(`/grades/students/${id}/progress`),
      ]);
      return { tests, progress };
    },
  });
}

import type {
  LessonDto,
  StudentListRow,
  StudentProgressResponse,
  TestResultItem,
} from '@lg/contracts';
import { type QueryClient, useQuery } from '@tanstack/react-query';
import type { ApiClient } from '@lg/ui-core';
import type { AttendanceRow } from './guardian-map.js';
import { useApi, useClock } from './deps.js';
import { monthStart } from './student-map.js';
import { addDays, weekDates } from './time.js';

/** Joriy oʻquvchi (server scope — faqat oʻzi; koʻrish rejimida ham — oʻquvchi tokeni bilan). */
export function useCurrentStudent(enabled = true) {
  const api = useApi();
  return useQuery({
    enabled,
    queryKey: studentKeys.me(),
    queryFn: () => fetchOwnStudent(api),
  });
}

/** Kesh kalitlari — ekran va ochilishdagi oldindan yuklash (`prefetchStudentHome`) bir xil. */
export const studentKeys = {
  me: () => ['student', 'me'] as const,
  today: (id: string | undefined, today: string) => ['student', 'today', id, today] as const,
};

/** Oʻquvchining oʻzi (server scope — faqat oʻzi). */
async function fetchOwnStudent(api: ApiClient): Promise<StudentListRow | null> {
  const res = await api.request<{ items: StudentListRow[] }>('/students?limit=1');
  return res.items[0] ?? null;
}

/** «Bugun» uchun: shu hafta dushanbasidan ikki hafta oldingacha darslar va bugungacha davomat. */
export interface StudentTodayData {
  lessons: LessonDto[];
  attendance: AttendanceRow[];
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
  const monday = weekDates(today)[0] ?? today;
  const [lessons, attendance] = await Promise.all([
    api.request<LessonDto[]>(`/students/${id}/lessons?from=${monday}&to=${addDays(today, 14)}`),
    api.request<AttendanceRow[]>(`/attendance/history?studentId=${id}&from=${monday}&to=${today}`),
  ]);
  return { lessons, attendance };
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
    queryKey: studentKeys.me(),
    queryFn: () => fetchOwnStudent(api),
  });
  if (!me) return;
  await qc.prefetchQuery({
    queryKey: studentKeys.today(me.id, today),
    queryFn: () => fetchStudentToday(api, me.id, today),
  });
}

/** Test natijalari va progress (M-STU-03). */
export function useStudentResults(id: string | undefined, enabled = true) {
  const api = useApi();
  return useQuery({
    queryKey: ['student', 'results', id],
    enabled: Boolean(id) && enabled,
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

/** Shu oy darslari: davomati hali olinmagani oy kunlarida boʻsh doira boʻlib turadi. */
export function useMonthLessons(id: string | undefined) {
  const api = useApi();
  const today = useClock().today();
  return useQuery({
    queryKey: ['student', 'month-lessons', id, today],
    enabled: id !== undefined,
    queryFn: () =>
      api.request<LessonDto[]>(`/students/${id}/lessons?from=${monthStart(today)}&to=${today}`),
  });
}

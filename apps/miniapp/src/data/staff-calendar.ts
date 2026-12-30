import type { HolidayDto, LessonDto } from '@lg/contracts';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useApi, useClock } from './deps.js';
import { ORG_KEY } from './staff-org.js';
import { atTashkent, weekDates } from './time.js';

export interface LessonWhen {
  date: string;
  startTime: string;
  endTime: string;
  /** `undefined` — guruh/dars xonasi. */
  roomId?: string | null;
}

const minutes = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));

/** Sana o'tmagan, dars kamida 15 daqiqa (server qoidasi). */
export const whenReady = (w: LessonWhen, today: string): boolean =>
  w.date >= today &&
  w.startTime !== '' &&
  w.endTime !== '' &&
  minutes(w.endTime) - minutes(w.startTime) >= 15;

/** Dars bilan nima qilish mumkin (server ham tekshiradi). */
export function lessonActions(l: LessonDto, today: string, now: Date) {
  const open = l.date.slice(0, 7) >= today.slice(0, 7);
  const cancelled = l.status === 'cancelled';
  return {
    cancel: !cancelled && open,
    move: l.status === 'scheduled' && open,
    replace: !cancelled,
    restore:
      cancelled && l.cancelSource === 'manual' && l.compensation !== 'makeup' && l.date >= today,
    makeup: cancelled && l.compensation !== 'makeup' && open,
    attendance: !cancelled && l.date <= today,
    // Baho dars boshlangandan keyin qoʻyiladi.
    grades: !cancelled && atTashkent(l.date, l.startTime) <= now,
  };
}

/** Dars hozir ketyapti (bekor qilinmagan). */
export const lessonNow = (l: LessonDto, now: Date): boolean =>
  l.status !== 'cancelled' &&
  atTashkent(l.date, l.startTime) <= now &&
  now < atTashkent(l.date, l.endTime);

/** Dars tugagan: bekor qilinsa ham «boʻlmaydi» deb xabar yuborishning maʼnosi yoʻq. */
export const lessonOver = (l: LessonDto, now: Date): boolean =>
  atTashkent(l.date, l.endTime) <= now;

/** Tanlangan kun «Orqaga» qaytganda ham turadi; ertasi kuni ochilsa — yana bugun. */
let picked: { date: string; on: string } | null = null;

export function useCalendarDay() {
  const today = useClock().today();
  const [date, set] = useState(picked?.on === today ? picked.date : today);
  const setDate = (d: string) => {
    picked = { date: d, on: today };
    set(d);
  };
  return { date, setDate, today };
}
export type CalendarDay = ReturnType<typeof useCalendarDay>;

/** Hafta darslari (bitta so'rov — kunlar orasida kutmasdan). */
export function useWeekLessons(date: string, enabled = true) {
  const api = useApi();
  const week = weekDates(date);
  return useQuery({
    queryKey: [...ORG_KEY, 'week', week[0]],
    enabled,
    queryFn: () => api.request<LessonDto[]>(`/lessons?from=${week[0]}&to=${week[6]}`),
    placeholderData: keepPreviousData,
  });
}

export function useLesson(id: string) {
  const api = useApi();
  return useQuery({
    queryKey: [...ORG_KEY, 'lesson', id],
    queryFn: () => api.request<LessonDto>(`/lessons/${id}`),
  });
}

export function useHolidays(year: number) {
  const api = useApi();
  return useQuery({
    queryKey: [...ORG_KEY, 'holidays', year],
    queryFn: () => api.request<HolidayDto[]>(`/holidays?year=${year}`),
    placeholderData: keepPreviousData,
  });
}

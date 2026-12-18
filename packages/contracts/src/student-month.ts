import { z } from 'zod';
import { ATTENDANCE_STATUSES } from './attendance.js';

/** Nur tasmasi belgisi: davomat holati yoki `pending` — belgilanmagan / hali boʻlmagan dars. */
export const MONTH_LIGHTS = [...ATTENDANCE_STATUSES, 'pending'] as const;
export type MonthLight = (typeof MONTH_LIGHTS)[number];

/** `GET /attendance/students/:id/month` — `month` berilmasa joriy oy (Toshkent). */
export const StudentMonthQuery = z.object({
  month: z
    .string()
    .regex(/^\d{4}-(0[1-9]|1[0-2])$/)
    .optional(),
});
export type StudentMonthQuery = z.infer<typeof StudentMonthQuery>;

export const StudentMonthLesson = z.object({
  lessonId: z.string(),
  date: z.string(),
  startTime: z.string(),
  light: z.enum(MONTH_LIGHTS),
});

/**
 * Tun bloki darsi: bugungi (ketayotgan → keyingi → oxirgi tugagan) yoki bugun dars boʻlmasa
 * eng yaqin kelgusi dars (`date` > bugun, `phase = 'before'`).
 */
export const StudentCurrentLesson = z.object({
  lessonId: z.string(),
  date: z.string(),
  startTime: z.string(),
  endTime: z.string(),
  groupName: z.string(),
  roomName: z.string().nullable(),
  teacherName: z.string().nullable(),
  phase: z.enum(['before', 'during', 'after']),
  status: z.enum(ATTENDANCE_STATUSES).nullable(),
  markedAt: z.string().nullable(),
});
export type StudentCurrentLesson = z.infer<typeof StudentCurrentLesson>;

/** R-02a: oy boʻyicha davomat ketma-ketligi (nur tasmasi) va «hozirgi dars». */
export const StudentMonth = z.object({
  studentId: z.string(),
  month: z.string(),
  /** Bekor qilingan darslarsiz, sana va vaqt tartibida. */
  lessons: z.array(StudentMonthLesson),
  /** «`held` darsdan `attended` tasiga keldi»: belgilangan darslar va keldi + kechikdi. */
  held: z.number().int(),
  attended: z.number().int(),
  /** Faqat joriy oy soʻralganda; boshqa oyda — `null`. */
  current: StudentCurrentLesson.nullable(),
});
export type StudentMonth = z.infer<typeof StudentMonth>;

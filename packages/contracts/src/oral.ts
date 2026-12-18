import { z } from 'zod';

/**
 * T-319 «Savol-javob» (og'zaki so'rov, BR-48): ustoz guruh uchun mavzuni o'zi yozadi va har
 * o'quvchiga «O'tdi» / «O'tmadi» belgisini qo'yadi. Belgisiz o'quvchi — qatnashmagan (yozuv yo'q).
 */
export const ORAL_TOPIC_MAX = 200;
export const ORAL_NOTE_MAX = 300;

export const OralMarkInput = z.object({
  studentId: z.uuid(),
  passed: z.boolean(),
  note: z.string().trim().max(ORAL_NOTE_MAX).optional(),
});
export type OralMarkInput = z.infer<typeof OralMarkInput>;

/** Yaratish: mavzu, sana (odatda dars kuni) va belgilar (bo'sh bo'lishi mumkin — keyin qo'yiladi). */
export const CreateOralCheckRequest = z.object({
  groupId: z.uuid(),
  topic: z.string().trim().min(1).max(ORAL_TOPIC_MAX),
  date: z.iso.date(),
  marks: z.array(OralMarkInput).max(200).default([]),
});
export type CreateOralCheckInput = z.infer<typeof CreateOralCheckRequest>;

/** Tahrirlash: `marks` — to'liq ro'yxat (yo'q o'quvchining belgisi olib tashlanadi). */
export const UpdateOralCheckRequest = z.object({
  topic: z.string().trim().min(1).max(ORAL_TOPIC_MAX),
  date: z.iso.date(),
  marks: z.array(OralMarkInput).max(200),
});
export type UpdateOralCheckInput = z.infer<typeof UpdateOralCheckRequest>;

export const OralChecksQuery = z.object({ groupId: z.uuid() });
export type OralChecksQueryInput = z.infer<typeof OralChecksQuery>;

export const OralCheckItem = z.object({
  id: z.uuid(),
  groupId: z.uuid(),
  topic: z.string(),
  date: z.string(),
  passed: z.number().int(),
  failed: z.number().int(),
  /** Sanada guruhda bo'lgan o'quvchilar soni. */
  students: z.number().int(),
});
export type OralCheckItem = z.infer<typeof OralCheckItem>;

export const OralChecksResponse = z.object({ items: z.array(OralCheckItem) });
export type OralChecksResponse = z.infer<typeof OralChecksResponse>;

/** Ustoz ekrani: sanada guruhda bo'lganlar ro'yxati va ularning belgisi (`null` — qatnashmagan). */
export const OralCheckDetail = OralCheckItem.extend({
  groupName: z.string(),
  editable: z.boolean(),
  roster: z.array(
    z.object({
      studentId: z.uuid(),
      fullName: z.string(),
      code: z.number().int(),
      passed: z.boolean().nullable(),
      note: z.string().nullable(),
    }),
  ),
});
export type OralCheckDetail = z.infer<typeof OralCheckDetail>;

/** Yangi savol-javob uchun ro'yxat (hali saqlanmagan): `GET /oral-checks/roster`. */
export const OralRosterQuery = z.object({ groupId: z.uuid(), date: z.iso.date() });
export type OralRosterQueryInput = z.infer<typeof OralRosterQuery>;

/** O'quvchi/ota-ona: bitta savol-javob natijasi. */
export const OralResultItem = z.object({
  id: z.uuid(),
  date: z.string(),
  topic: z.string(),
  passed: z.boolean(),
  note: z.string().nullable(),
});
export type OralResultItem = z.infer<typeof OralResultItem>;

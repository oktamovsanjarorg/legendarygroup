import { z } from 'zod';

/**
 * Ustozning oʻz oʻquvchi kodlari (T-128, Q-92, Q-146): titul varaq va Excel importi uchun 3 xonali.
 * Har ustozda alohida baza. Guruhga yozilganda tizim boʻsh kodni oʻzi beradi, xohlagan oʻzgartiradi.
 */
export const TEACHER_CODE_MAX = 999;
export const TeacherStudentCode = z.number().int().min(1).max(TEACHER_CODE_MAX);

export const TeacherCodesQuery = z.object({ groupId: z.uuid() });

export const TeacherCodeRow = z.object({
  studentId: z.string(),
  fullName: z.string(),
  /** Ustoz bergan kod; `null` — hali berilmagan. */
  code: TeacherStudentCode.nullable(),
  /** Kod yoʻq boʻlsa — tizim taklifi (boʻsh kod); bor boʻlsa `null`. */
  suggested: TeacherStudentCode.nullable(),
});
export const TeacherCodesResult = z.object({ items: z.array(TeacherCodeRow) });

/** `PUT /api/teacher-codes`: `code: null` — kodni olib tashlash. Bir soʻrovda kod takrorlanmaydi. */
export const SaveTeacherCodesRequest = z
  .object({
    groupId: z.uuid(),
    items: z
      .array(z.object({ studentId: z.uuid(), code: TeacherStudentCode.nullable() }))
      .min(1)
      .max(200),
  })
  .refine(
    (v) => {
      const codes = v.items.flatMap((i) => (i.code === null ? [] : [i.code]));
      return new Set(codes).size === codes.length;
    },
    { message: 'DUPLICATE_CODE', path: ['items'] },
  );

/**
 * T-554: formadagi «Titul kodi». `studentId` — bazadagi oʻquvchi (kodi boʻlsa, oʻsha qoladi);
 * `code` — xodim yozgan kod boʻshmi.
 */
export const TeacherCodeSuggestionQuery = z.object({
  groupId: z.uuid(),
  studentId: z.uuid().optional(),
  code: z.coerce.number().pipe(TeacherStudentCode).optional(),
});
export const TeacherCodeSuggestion = z.object({
  /** Guruhning asosiy ustozi; `null` — ustoz yoʻq, kod soʻralmaydi. */
  teacher: z.object({ id: z.string(), fullName: z.string() }).nullable(),
  /** Oʻquvchida shu ustozning kodi bor. */
  current: TeacherStudentCode.nullable(),
  /** Boʻsh kod; `null` — hammasi band. */
  suggested: TeacherStudentCode.nullable(),
  /** Soʻralgan `code` kimda (band boʻlsa). */
  takenBy: z.string().nullable(),
});

/** 409 `STUDENT_CODE_TAKEN` tafsiloti: kod kimniki va boʻsh kod taklifi. */
export const TeacherCodeTakenDetails = z.object({
  code: TeacherStudentCode,
  takenBy: z.string().nullable(),
  suggested: TeacherStudentCode.nullable(),
});

/** Oʻquvchi kartasi: hozirgi guruhlari ustozlaridagi titul kodlari. */
export const StudentTeacherCode = z.object({
  teacherId: z.string(),
  teacherName: z.string(),
  groups: z.array(z.object({ id: z.string(), name: z.string() })),
  code: TeacherStudentCode.nullable(),
});
export const StudentTeacherCodes = z.object({ items: z.array(StudentTeacherCode) });
export const SetStudentTeacherCodeRequest = z.object({
  teacherId: z.uuid(),
  code: TeacherStudentCode,
});

export type TeacherCodeSuggestion = z.infer<typeof TeacherCodeSuggestion>;
export type TeacherCodeTakenDetails = z.infer<typeof TeacherCodeTakenDetails>;
export type StudentTeacherCode = z.infer<typeof StudentTeacherCode>;
export type StudentTeacherCodes = z.infer<typeof StudentTeacherCodes>;
export type SetStudentTeacherCodeRequest = z.infer<typeof SetStudentTeacherCodeRequest>;
export type TeacherCodeRow = z.infer<typeof TeacherCodeRow>;
export type TeacherCodesResult = z.infer<typeof TeacherCodesResult>;
export type SaveTeacherCodesRequest = z.infer<typeof SaveTeacherCodesRequest>;

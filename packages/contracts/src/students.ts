import { z } from 'zod';
import { AuthUser } from './auth.js';
import { FirstMonthFull } from './enrollments.js';
import { ORG_LIST_FILTERS } from './org.js';
import { normalizePhone } from './phone.js';

/** O'quvchilar va ota-onalar (T-105, FR-STU-1/2/5/6, FR-AUTH-6). */

export const GENDERS = ['male', 'female'] as const;
/** Manba (FR-STU-1 "qayerdan eshitgan") — lidlar bilan umumiy (T-107). */
export const ACQUISITION_SOURCES = [
  'instagram',
  'telegram',
  'referral',
  'banner',
  'website',
  'other',
] as const;
/** Qarindoshlik (FR-STU-2): ota / ona / vasiy / boshqa. */
export const GUARDIAN_RELATIONS = ['father', 'mother', 'guardian', 'other'] as const;

export type Gender = (typeof GENDERS)[number];
export type AcquisitionSource = (typeof ACQUISITION_SOURCES)[number];
export type GuardianRelation = (typeof GUARDIAN_RELATIONS)[number];

/** Istalgan yozuvdagi telefon → E.164 (`normalizePhone`); yaroqsiz — `INVALID_PHONE`. */
export const PhoneInput = z.string().transform((raw, ctx) => {
  const phone = normalizePhone(raw);
  if (phone) return phone;
  ctx.addIssue({ code: 'custom', message: 'INVALID_PHONE' });
  return z.NEVER;
});

const IsoDate = z.iso.date();
const FullName = z.string().trim().min(2).max(120);
const ShortText = (max: number) => z.string().trim().min(1).max(max);

const StudentFields = z.object({
  fullName: FullName,
  birthDate: IsoDate.nullable(),
  gender: z.enum(GENDERS).nullable(),
  phone: PhoneInput.nullable(),
  school: ShortText(120).nullable(),
  grade: ShortText(20).nullable(),
  source: z.enum(ACQUISITION_SOURCES).nullable(),
  notes: z.string().trim().max(2000).nullable(),
  photoFileId: z.uuid().nullable(),
});

export const GuardianInput = z.object({
  fullName: FullName,
  phone: PhoneInput,
  relation: z.enum(GUARDIAN_RELATIONS),
  isPrimary: z.boolean().default(false),
  /** Xabarlar shu ota-onaga boradimi (T-109). */
  notify: z.boolean().default(true),
});

/**
 * `POST /api/students`. Bir xil ism + tug'ilgan sana bo'lsa — 409 `POSSIBLE_DUPLICATE`
 * (`details.matches`); Admin tekshirib `allowDuplicate: true` bilan qayta yuboradi.
 */
export const CreateStudentRequest = StudentFields.partial()
  .required({ fullName: true })
  .extend({
    guardians: z.array(GuardianInput).max(4).default([]),
    allowDuplicate: z.boolean().default(false),
    /** Q-97: bitta qadamda guruhga ham yozish (Mini App «Yangi oʻquvchi»). */
    enrollment: z
      .object({ groupId: z.uuid(), startDate: IsoDate, firstMonthFull: FirstMonthFull })
      .optional(),
  });

export const UpdateStudentRequest = StudentFields.partial().refine(
  (v) => Object.keys(v).length > 0,
  { message: 'EMPTY_PATCH' },
);

export const LinkGuardianRequest = GuardianInput;
export const RenameGuardianRequest = z.object({ fullName: FullName });
export const UpdateGuardianLinkRequest = z
  .object({
    relation: z.enum(GUARDIAN_RELATIONS),
    isPrimary: z.boolean(),
    notify: z.boolean(),
  })
  .partial()
  .refine((v) => Object.keys(v).length > 0, { message: 'EMPTY_PATCH' });

/** Qidiruv (FR-STU-5): `q` — ism (normalizatsiya bilan), kod yoki telefon (o'quvchi/ota-ona). */
/** Ro'yxat tartibi (T-177): yangi qo'shilgan, ism (A–Z), kod. */
export const STUDENT_SORTS = ['newest', 'name', 'code', 'course'] as const;
export type StudentSort = (typeof STUDENT_SORTS)[number];

export const StudentListQuery = z.object({
  q: z.string().trim().max(100).optional(),
  status: z.enum(ORG_LIST_FILTERS).default('active'),
  /** Guruhga bugun yozilganlar (T-106). */
  groupId: z.uuid().optional(),
  /** Kurs (fan) bo'yicha: shu kursning amaldagi guruhlariga bugun yozilganlar (T-177). */
  courseId: z.uuid().optional(),
  /** T-524: fan (guruh «Fan» yorligʻi) — shu fandagi amaldagi guruhlarga bugun yozilganlar. */
  subject: z.string().trim().min(1).max(60).optional(),
  /**
   * T-318: `missing` — birorta ota-onasi botga ulanmagan (unga hech qanday xabar bormaydi), taklif qilish uchun;
   * `linked` — kamida bittasi ulangan.
   */
  parentBot: z.enum(['linked', 'missing']).optional(),
  /** `none` — bugun hech bir guruhga yozilmagan (guruhsiz) faol o'quvchilar. */
  group: z.enum(['none']).optional(),
  sort: z.enum(STUDENT_SORTS).default('newest'),
  cursor: z.string().max(200).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});

/** Roʻyxat boʻlimlari soni (qidiruv/fan/ota-ona filtri bilan): faol, guruhsiz, arxiv. */
export const StudentCountsQuery = StudentListQuery.pick({
  q: true,
  groupId: true,
  courseId: true,
  subject: true,
  parentBot: true,
});
export const StudentCounts = z.object({
  active: z.number().int(),
  noGroup: z.number().int(),
  archived: z.number().int(),
});
export type StudentCounts = z.infer<typeof StudentCounts>;

export const GuardianLookupQuery = z.object({ phone: PhoneInput });

/** Xodim o'quvchi/ota-ona panelini ko'rish rejimida ochadi (Sanjar, 2026-12-15) — audit uchun. */
export const STAFF_VIEWS = ['student', 'guardian'] as const;
export const StaffViewRequest = z.object({
  view: z.enum(STAFF_VIEWS),
  /** Ota-ona panelida: aynan qaysi ota-ona (bo'sh — Telegramga ulangan birinchisi). */
  guardianId: z.string().uuid().optional(),
});
export type StaffViewRequest = z.infer<typeof StaffViewRequest>;
export type StaffViewKind = (typeof STAFF_VIEWS)[number];

/** Ko'rish rejimi sessiyasi: ko'rilayotgan foydalanuvchi nomidan qisqa muddatli token (faqat o'qish). */
export const StaffViewResult = z.object({
  accessToken: z.string(),
  expiresAt: z.string(),
  view: z.enum(STAFF_VIEWS),
  /** Kim sifatida ko'rilyapti (ekrandagi tasma uchun). */
  name: z.string(),
  user: AuthUser,
});
export type StaffViewResult = z.infer<typeof StaffViewResult>;

export const StudentGuardianSchema = z.object({
  guardianId: z.string(),
  fullName: z.string(),
  /** Field-level (02 §3): Ustozga — `null`; Ota-onaga — faqat o'ziniki. */
  phone: z.string().nullable(),
  relation: z.enum(GUARDIAN_RELATIONS),
  isPrimary: z.boolean(),
  notify: z.boolean(),
  /** Bot orqali bog'langanmi (FR-AUTH-1). */
  linked: z.boolean(),
  /** T-523: botni bloklagan (Telegram 403) — faqat direktor/admin ko'radi. */
  botBlocked: z.boolean().optional(),
});

export const StudentListItem = z.object({
  id: z.string(),
  code: z.number().int(),
  fullName: z.string(),
  birthDate: z.string().nullable(),
  phone: z.string().nullable(),
  archivedAt: z.string().nullable(),
});

/**
 * Ro'yxat qatori (W-05): kartochkani ochmasdan ko'rinadigan qo'shimcha ma'lumot.
 * `guardian.phone` — field-level (02 §3): Ustozga `null`, Ota-onaga faqat o'ziniki.
 */
export const StudentListRow = StudentListItem.extend({
  /** Bugun yozilgan guruhlar (T-106). */
  groups: z.array(z.object({ id: z.string(), name: z.string() })),
  /** Bugun yozilgan guruhlarining hammasida muzlatilgan (BR-9). */
  frozen: z.boolean(),
  /** Asosiy ota-ona. */
  guardian: z.object({ fullName: z.string(), phone: z.string().nullable() }).nullable(),
  /** T-187: bugungi fani (bir nechta bo'lsa — alifbo bo'yicha birinchisi); `sort=course`da bo'lim. */
  course: z.string().nullable(),
  /** Roʻyxat teglari: oʻquvchi botga ulangan; birorta ota-onasi botga ulangan. */
  telegram: z.boolean().optional(),
  guardianTelegram: z.boolean().optional(),
});

export const StudentDetail = StudentListItem.extend({
  gender: z.enum(GENDERS).nullable(),
  school: z.string().nullable(),
  grade: z.string().nullable(),
  /** Ichki maydonlar (manba, izoh) — faqat xodimlarga; Ota-onaga `null`. */
  source: z.enum(ACQUISITION_SOURCES).nullable(),
  notes: z.string().nullable(),
  photoFileId: z.string().nullable(),
  guardians: z.array(StudentGuardianSchema),
  accessCodeSet: z.boolean(),
  telegramLinked: z.boolean(),
  /** T-523: o'quvchi yoki ota-onalaridan biri botni bloklagan (direktor/admin). */
  botBlocked: z.boolean().optional(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export const StudentAccessCodeResult = z.object({
  code: z.string().regex(/^\d{6}$/),
  updatedAt: z.string(),
});

export const STUDENT_LINK_RESULTS = [
  'linked',
  'invalid',
  'already_linked',
  /** Oʻquvchi yoki telefon egasi boshqa Telegram akkauntga bogʻlangan — Admin uzadi. */
  'in_use',
  'rate_limited',
] as const;
export type StudentLinkResultCode = (typeof STUDENT_LINK_RESULTS)[number];

export const BotStudentLinkRequest = z.object({
  telegramId: z.coerce.bigint().positive(),
  phone: z.string().min(7).max(20),
  code: z.string().min(6).max(6),
});

export const BotStudentLinkResult = z.object({
  result: z.enum(STUDENT_LINK_RESULTS),
  fullName: z.string().optional(),
});

/**
 * T-221: oʻquvchi faqat raqam bilan (kodsiz). Raqam — Telegram imzolagan kontakt, shuning uchun
 * egalik isbotlangan; `not_found` — raqam bitta faol oʻquvchiga mos kelmadi (kod bilan kirish qoladi).
 */
export const BotStudentPhoneLinkRequest = z.object({
  telegramId: z.coerce.bigint().positive(),
  phone: z.string().min(7).max(20),
});

export const BotStudentPhoneLinkResult = z.object({
  result: z.enum(['linked', 'already_linked', 'in_use', 'not_found']),
  fullName: z.string().optional(),
});

export const StudentListResult = z.object({
  items: z.array(StudentListRow),
  nextCursor: z.string().nullable(),
});

export const GuardianLookupResult = z.object({
  guardian: z
    .object({
      id: z.string(),
      fullName: z.string(),
      phone: z.string(),
      children: z.array(z.object({ id: z.string(), fullName: z.string(), code: z.number() })),
    })
    .nullable(),
});

export type CreateStudentRequest = z.input<typeof CreateStudentRequest>;
export type UpdateStudentRequest = z.infer<typeof UpdateStudentRequest>;
export type GuardianInput = z.infer<typeof GuardianInput>;
export type UpdateGuardianLinkRequest = z.infer<typeof UpdateGuardianLinkRequest>;
export type StudentGuardian = z.infer<typeof StudentGuardianSchema>;
export type StudentListItem = z.infer<typeof StudentListItem>;
export type StudentListRow = z.infer<typeof StudentListRow>;
export type StudentDetail = z.infer<typeof StudentDetail>;
export type StudentListResult = z.infer<typeof StudentListResult>;
export type GuardianLookupResult = z.infer<typeof GuardianLookupResult>;
export type StudentAccessCodeResult = z.infer<typeof StudentAccessCodeResult>;
export type BotStudentLinkRequest = z.infer<typeof BotStudentLinkRequest>;
export type BotStudentLinkResult = z.infer<typeof BotStudentLinkResult>;
export type BotStudentPhoneLinkRequest = z.infer<typeof BotStudentPhoneLinkRequest>;
export type BotStudentPhoneLinkResult = z.infer<typeof BotStudentPhoneLinkResult>;

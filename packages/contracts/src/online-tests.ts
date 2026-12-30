import { z } from 'zod';

/**
 * T-271 F9 onlayn test (ADR 0013, plan-2026-12 §C2): ma'lumot shakllari. Mavjud `tests`ning turi — `mode = 'online'`;
 * yakuniy ball `test_results`ga tushadi. Kalit (`test_answer_keys`) klientga hech qachon ketmaydi.
 */
export const TEST_MODES = ['offline', 'online'] as const;
export type TestMode = (typeof TEST_MODES)[number];

/** `@lg/domain` `Scale` bilan bir xil; Rasch — T-281. */
export const TEST_SCALES = ['percent', 'five_point', 'dtm189', 'none'] as const;
export type TestScale = (typeof TEST_SCALES)[number];

export const ATTEMPT_STATUSES = ['started', 'submitted', 'expired'] as const;
export type AttemptStatus = (typeof ATTEMPT_STATUSES)[number];

/** Javoblarni ko'rsatish siyosati: hech qachon / test yopilgach / topshirgach. */
export const ANSWER_REVEAL = ['never', 'after_close', 'after_submit'] as const;
export type AnswerReveal = (typeof ANSWER_REVEAL)[number];

/** utest `01 §10` chegaralari. */
export const ONLINE_TEST_LIMITS = {
  minQuestions: 1,
  maxQuestions: 200,
  maxVariants: 6,
  maxSections: 12,
  maxTextAnswerLen: 120,
  maxAlternatives: 8,
  maxTargetGroups: 50,
  maxTargetStudents: 500,
} as const;

const L = ONLINE_TEST_LIMITS;
const IsoDateTime = z.iso.datetime({ offset: true });

export const OnlineTestSettingsSchema = z
  .object({
    /** Vaqt chegarasi, daqiqa; yo'q — cheklanmagan. */
    timeLimitMin: z.number().int().min(1).max(600).optional(),
    opensAt: IsoDateTime.optional(),
    closesAt: IsoDateTime.optional(),
    reveal: z.enum(ANSWER_REVEAL).default('after_close'),
    /** Variantlar soni (4 → a..d), kalit parseri uchun. */
    variants: z.number().int().min(2).max(L.maxVariants).default(4),
    /** T-280: oxirgi N savol yozma javobli (raqam yoki matn); 0/yo'q — hammasi variantli. */
    writtenCount: z.number().int().min(0).max(L.maxQuestions).optional(),
  })
  .refine((s) => !s.opensAt || !s.closesAt || Date.parse(s.opensAt) < Date.parse(s.closesAt), {
    message: 'opensAt closesAt dan oldin boʻlsin',
    path: ['closesAt'],
  });
export type OnlineTestSettings = z.infer<typeof OnlineTestSettingsSchema>;

/** Bazada saqlanadigan sozlama: soʻrovdagi maydonlar + serverning oʻzi yozadigan ikki vaqt (T-535). */
export type StoredTestSettings = Partial<OnlineTestSettings> & {
  /** Yuborilmagan testning rejalangan boshlanishi; yuborilganda `opensAt`ga oʻtadi. */
  plannedAt?: string;
  /**
   * T-584: natijalar Exceldan kelgan qogʻoz test (`ExcelImportKind`). Onlayn ochilmaydi (`opensAt` yoʻq), shuning
   * uchun oʻzi eʼlon ham qilinmaydi — ota-onaga faqat xodim yuboradi.
   */
  paper?: 'scores' | 'marks' | 'answers';
  /** «Test ochildi» eventi yozilgan vaqt — rejalangan test bir marta xabar qiladi. */
  notifiedAt?: string;
};

const Num = z.union([z.number().finite(), z.string().regex(/^-?\d+(\.\d+)?$/u)]);
const Choice = z.string().regex(/^[a-f]$/u);
const Alternatives = <T extends z.ZodTypeAny>(t: T) => z.array(t).min(1).max(L.maxAlternatives);

/** Bitta savol kaliti (`test_answer_keys.expected`), `@lg/domain` `Expected` bilan bir xil. */
export const ExpectedAnswerSchema = z.union([
  z.object({ t: z.literal('choice'), v: Choice }).strict(),
  z.object({ t: z.literal('choice'), any: Alternatives(Choice) }).strict(),
  z
    .object({ t: z.literal('numeric'), v: Num, tol: Num.optional(), tolPct: Num.optional() })
    .strict(),
  z
    .object({
      t: z.literal('text'),
      any: Alternatives(z.string().trim().min(1).max(L.maxTextAnswerLen)),
      norm: z.enum(['uz', 'uz+cyr']).optional(),
      ignoreSpaces: z.boolean().optional(),
    })
    .strict(),
  z.object({ t: z.literal('void') }).strict(),
]);
export type ExpectedAnswer = z.infer<typeof ExpectedAnswerSchema>;

/** Bo'lim (blok): savol oralig'i va ball — millipoint satr ko'rinishida (JSON'da bigint yo'q), "3100" = 3.1. */
export const OnlineSectionSchema = z
  .object({
    id: z.string().trim().min(1).max(40),
    from: z.number().int().min(1).max(L.maxQuestions),
    to: z.number().int().min(1).max(L.maxQuestions),
    pointsMilli: z.string().regex(/^\d{1,6}$/u),
    penaltyMilli: z
      .string()
      .regex(/^\d{1,6}$/u)
      .optional(),
  })
  .refine((s) => s.from <= s.to, { message: 'from ≤ to', path: ['to'] });
export type OnlineSection = z.infer<typeof OnlineSectionSchema>;

/** O'quvchi javoblari: savol raqami → xom javob (null — bo'sh). */
export const AttemptAnswersSchema = z.record(
  z.string().regex(/^\d{1,3}$/u),
  z.string().max(L.maxTextAnswerLen).nullable(),
);
export type AttemptAnswers = z.infer<typeof AttemptAnswersSchema>;

// ---------------- T-272: ustoz API ----------------

const YMD = z.string().regex(/^\d{4}-\d{2}-\d{2}$/u);
const Sections = z.array(OnlineSectionSchema).min(1).max(L.maxSections);

/** T-535: test kimga — guruhlar va/yoki alohida oʻquvchilar; ikkalasi ham boʻsh — «hozircha hech kim». */
export const TestTargetsSchema = z.object({
  groupIds: z.array(z.string().uuid()).max(L.maxTargetGroups).default([]),
  studentIds: z.array(z.string().uuid()).max(L.maxTargetStudents).default([]),
});
export type TestTargets = z.infer<typeof TestTargetsSchema>;

/** Kalit: matn (`1-a 2-b …` yoki `abcd…`, variantli) yoki har savol uchun aniq javob (null — hali yo'q). */
export const SetAnswerKeyRequest = z.union([
  z
    .object({
      text: z.string().trim().min(1).max(4000),
      /** T-280: yozma savollar kaliti — har qatorda bitta savol: `31: 12,5` yoki `32: Navoiy | Navoi`. */
      written: z.string().trim().max(4000).optional(),
    })
    .strict(),
  z
    .object({ answers: z.array(ExpectedAnswerSchema.nullable()).min(1).max(L.maxQuestions) })
    .strict(),
]);
export type SetAnswerKeyRequest = z.infer<typeof SetAnswerKeyRequest>;

const OnlineTestFields = z.object({
  title: z.string().trim().min(1).max(120),
  date: YMD,
  questionCount: z.number().int().min(L.minQuestions).max(L.maxQuestions),
  scale: z.enum(TEST_SCALES).default('percent'),
  settings: OnlineTestSettingsSchema.optional(),
  /** Berilmasa — bitta bo'lim, har savol 1 ball. */
  sections: Sections.optional(),
  targets: TestTargetsSchema.optional(),
  /** Savollar fayli (`test_paper`), oldindan yuklangan. */
  fileId: z.string().uuid().optional(),
  key: SetAnswerKeyRequest.optional(),
  /** Darhol yuborish: test, fayl, kalit va «Test ochildi» eventi bitta tranzaksiyada. */
  send: z.boolean().default(false),
});

/** T-535: yuborish uchun kalit, fayl va kamida bitta oluvchi kerak — xabar savolsiz ketmaydi. */
const canSend = (r: { send: boolean; key?: unknown; fileId?: string; targets?: TestTargets }) =>
  !r.send ||
  (r.key !== undefined &&
    r.fileId !== undefined &&
    (r.targets?.groupIds.length ?? 0) + (r.targets?.studentIds.length ?? 0) > 0);
const CAN_SEND = { message: 'Yuborish uchun kalit, fayl va oluvchi kerak', path: ['send'] };

export const CreateOnlineTestRequest = OnlineTestFields.extend({
  /** Klient bergan ID: tarmoq uzilib qayta bosilsa, ikkinchi test ochilmaydi. */
  id: z.string().uuid().optional(),
  /** Eski klient (bitta guruh); yangisi — `targets`. */
  groupId: z.string().uuid().optional(),
})
  .refine((r) => r.groupId !== undefined || r.targets !== undefined, {
    message: 'targets kerak',
    path: ['targets'],
  })
  .refine(canSend, CAN_SEND);
export type CreateOnlineTestRequest = z.infer<typeof CreateOnlineTestRequest>;

/** T-535: yuborilmagan testni «Yangi test» formasidan toʻliq saqlash (va xohlansa yuborish). */
export const SaveOnlineTestRequest = OnlineTestFields.required({ targets: true }).refine(
  canSend,
  CAN_SEND,
);
export type SaveOnlineTestRequest = z.infer<typeof SaveOnlineTestRequest>;

/** Savollar soni va bo'limlar urinish boshlangach o'zgarmaydi (natijalar buziladi). */
export const UpdateOnlineTestRequest = z.object({
  title: z.string().trim().min(1).max(120).optional(),
  date: YMD.optional(),
  questionCount: z.number().int().min(L.minQuestions).max(L.maxQuestions).optional(),
  scale: z.enum(TEST_SCALES).optional(),
  settings: OnlineTestSettingsSchema.optional(),
  sections: Sections.optional(),
  /** Savollar fayli (PDF/rasm) — `files` modulida yuklangan; null — olib tashlash. */
  fileId: z.string().uuid().nullable().optional(),
});
export type UpdateOnlineTestRequest = z.infer<typeof UpdateOnlineTestRequest>;

/** draft — ochilmagan; scheduled — ochilish vaqti kelmagan; open — topshirish mumkin; closed — yopilgan. */
export const ONLINE_TEST_STATES = ['draft', 'scheduled', 'open', 'closed'] as const;
export type OnlineTestState = (typeof ONLINE_TEST_STATES)[number];

/** Ustoz ko'rinishi (kalitsiz). */
export interface OnlineTestView {
  id: string;
  /** Faqat bitta guruhga berilgan testda; koʻp guruh yoki oʻquvchilar — `targets`. */
  groupId: string | null;
  targets: TestTargetsView;
  title: string;
  date: string;
  mode: 'online';
  questionCount: number;
  scale: TestScale;
  settings: StoredTestSettings;
  sections: OnlineSection[];
  fileId: string | null;
  /** Savollar matni testning oʻzida (yozilgan yoki Word/Excel'dan) — fayl shart emas. */
  hasQuestions: boolean;
  keyVersion: number;
  /** Kalitda nechta savol bor (questionCount ga teng bo'lmaguncha test ochilmaydi). */
  keyCount: number;
  state: OnlineTestState;
  /** Hozirgi oluvchilar soni (ikki guruhdagi oʻquvchi — bir marta). */
  audience: number;
  /** Natijalar eʼlon qilinganmi va oxirgi eʼlondan keyin yangi natija bormi (ota-onaga ketmagan). */
  published: boolean;
  unsentResults: boolean;
}

/** Test kimga berilgan. Ustozga faqat oʻzi koʻra oladigan guruh va oʻquvchilar nomi bilan. */
export interface TestTargetsView {
  groups: { id: string; name: string }[];
  students: { id: string; fullName: string }[];
}

/** «Testlar» roʻyxati qatori: hamma guruhlar bitta roʻyxatda, test bir marta. */
export interface TeacherTestItem {
  id: string;
  title: string;
  date: string;
  mode: TestMode;
  /** Oddiy (qogʻoz) testda: eʼlon qilingan — `closed`, aks holda `draft`. */
  state: OnlineTestState;
  opensAt: string | null;
  closesAt: string | null;
  questionCount: number | null;
  /** Natijalari Exceldan kelgan qogʻoz test. */
  paper?: boolean;
  groups: { id: string; name: string }[];
  /** Alohida tanlangan oʻquvchilar soni. */
  students: number;
  audience: number;
  /** Topshirganlar (oddiy testda — balli kiritilganlar). */
  submitted: number;
  averagePercent: number | null;
}

/** «Kimga» ekrani: tanlash mumkin boʻlgan guruhlar va ularning bugungi oʻquvchilari. */
export interface TestAudienceOptions {
  groups: { id: string; name: string; role: 'main' | 'assistant' | null }[];
  students: { id: string; fullName: string; groupIds: string[] }[];
}

/** Faqat xodimga (test.manage). */
export interface AnswerKeyView {
  testId: string;
  keyVersion: number;
  answers: (ExpectedAnswer | null)[];
}

// ---------------- T-278: savol tahlili ----------------

/** FR-TST-6: bitta savol bo'yicha tahlil (ulushlar 0..100, diskriminatsiya −1..1 yoki null). */
export interface QuestionAnalysisView {
  q: number;
  void: boolean;
  correctPct: number;
  blankPct: number;
  discrimination: number | null;
  options: Record<string, number>;
}

export interface TestAnalysisView {
  testId: string;
  attempts: number;
  questions: QuestionAnalysisView[];
  /** «Eng qiyin 5 savol» — savol raqamlari. */
  hardest: number[];
}

// ---------------- T-280: shablonlar ----------------

/** MT-12 shablon chiplari: bo'limlar savollar soniga qarab quriladi (millipoint satr). */
export interface OnlineTemplate {
  id: 'simple' | 'dtm' | 'school';
  questionCount: number;
  scale: TestScale;
  variants: number;
  writtenCount: number;
  /** Bo'limlar: savollar ulushi (yig'indi = questionCount) va bir savol bali (millipoint). */
  blocks: { count: number; pointsMilli: string }[];
}

/** DTM 189: 3 × 30 savol — 3.1 / 2.1 / 1.1 ball (30·3.1 + 30·2.1 + 30·1.1 = 189). */
export const ONLINE_TEMPLATES: readonly OnlineTemplate[] = [
  {
    id: 'simple',
    questionCount: 30,
    scale: 'percent',
    variants: 4,
    writtenCount: 0,
    blocks: [{ count: 30, pointsMilli: '1000' }],
  },
  {
    id: 'school',
    questionCount: 20,
    scale: 'five_point',
    variants: 4,
    writtenCount: 0,
    blocks: [{ count: 20, pointsMilli: '1000' }],
  },
  {
    id: 'dtm',
    questionCount: 90,
    scale: 'dtm189',
    variants: 4,
    writtenCount: 0,
    blocks: [
      { count: 30, pointsMilli: '3100' },
      { count: 30, pointsMilli: '2100' },
      { count: 30, pointsMilli: '1100' },
    ],
  },
];

/** Shablon bloklari → `OnlineSection[]` (savollar soni o'zgarsa, oxirgi blok qolganini oladi). */
export function templateSections(tpl: OnlineTemplate, questionCount: number): OnlineSection[] {
  const out: OnlineSection[] = [];
  let from = 1;
  tpl.blocks.forEach((b, i) => {
    const last = i === tpl.blocks.length - 1;
    const to = last ? questionCount : Math.min(questionCount, from + b.count - 1);
    if (from <= to) out.push({ id: `b${i + 1}`, from, to, pointsMilli: b.pointsMilli });
    from = to + 1;
  });
  return out;
}

// ---------------- T-281, T-541 (BR-53): Rasch va daraja ----------------

export const RASCH_LEVELS = ['A+', 'A', 'B+', 'B', 'C+', 'C'] as const;
export type RaschLevel = (typeof RASCH_LEVELS)[number];

/**
 * `ok` — ball chiqadi (yoki topshiruvchi kutilmoqda); `no_subject` — test guruhlarining fani nomaʼlum yoki bir
 * nechta; `not_applicable` — bu shkala testga toʻgʻri kelmaydi (chet tili, DTM: bir nechta fan).
 */
export const RASCH_STATES = ['ok', 'no_subject', 'not_applicable'] as const;
export type RaschState = (typeof RASCH_STATES)[number];

export interface RaschStudentView {
  studentId: string;
  studentName: string | null;
  /** Bir xona; yangi hisobda 0..75, eskisida (`legacy`) 0..100. */
  standardScore: number;
  /** null — daraja chegarasidan past. */
  level: RaschLevel | null;
}

export interface TestRaschView {
  testId: string;
  state: RaschState;
  /** T-541 gacha tugagan test: oʻsha paytdagi hisobda qoladi. */
  legacy: boolean;
  attempts: number;
  /** false — topshiruvchi yetarli emas (`needed` ta kerak) yoki `state` ≠ `ok`; `students` boʻsh. */
  ready: boolean;
  needed: number;
  /** Savollar qiyinligi hali hisobga olinmagan (`calibrateAt` tadan kam topshirgan). */
  preliminary: boolean;
  calibrateAt: number;
  /** Fanda yozma qism bor (kimyo, biologiya, ona tili) — u bu ballga kirmaydi. */
  testPartOnly: boolean;
  students: RaschStudentView[];
}

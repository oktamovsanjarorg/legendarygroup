import type {
  AttemptAnswers,
  AttemptReviewItem,
  AttemptScoreView,
  ExpectedAnswer,
  OnlineTestSettings,
  OnlineTestState,
  TestSectionScore,
} from '@lg/contracts';
import type { TestRow } from '@lg/db';
import { type GradeOutput, gradeAttempt, type Scale } from '@lg/domain';
import { toDomainSections } from './online-tests.logic.js';

/**
 * T-273 (BR-45): urinishning sof qismi (DB'siz) — muddat, javoblarni birlashtirish, baholash.
 * Tarmoq kechikishi uchun muddatdan keyin qisqa imtiyoz: shu oraliqda kelgan saqlash qabul qilinadi.
 */
export const LATE_GRACE_MS = 10_000;

const minDate = (a: Date | null, b: Date | null): Date | null => {
  if (!a) return b;
  if (!b) return a;
  return a.getTime() <= b.getTime() ? a : b;
};

const closesAtOf = (settings: Partial<OnlineTestSettings>): Date | null =>
  settings.closesAt ? new Date(settings.closesAt) : null;

/** Boshlanganda: vaqt chegarasi va test yopilish vaqtining eng ertasi. */
export function deadlineOf(startedAt: Date, settings: Partial<OnlineTestSettings>): Date | null {
  const limit = settings.timeLimitMin
    ? new Date(startedAt.getTime() + settings.timeLimitMin * 60_000)
    : null;
  return minDate(limit, closesAtOf(settings));
}

/** Ustoz testni muddatidan oldin yopsa ham urinish o'sha paytda tugaydi. */
export const effectiveDeadline = (
  deadlineAt: Date | null,
  settings: Partial<OnlineTestSettings>,
): Date | null => minDate(deadlineAt, closesAtOf(settings));

export const isLate = (now: Date, deadline: Date | null): boolean =>
  deadline !== null && now.getTime() > deadline.getTime() + LATE_GRACE_MS;

/** Yangi javoblarni eskisiga qo'shadi; null — o'chirish. Savol raqami 1..N dan tashqarida bo'lsa — xatolar. */
export function mergeAnswers(
  old: AttemptAnswers,
  patch: AttemptAnswers,
  questionCount: number,
): { answers: AttemptAnswers } | { errors: string[] } {
  const errors = Object.keys(patch)
    .filter((k) => Number(k) < 1 || Number(k) > questionCount)
    .map((k) => `${k}-savol yoʻq (1–${questionCount}).`);
  if (errors.length) return { errors };
  const next = new Map(Object.entries(old));
  for (const [k, v] of Object.entries(patch)) {
    const key = String(Number(k));
    if (v === null || v.trim() === '') next.delete(key);
    else next.set(key, v);
  }
  const answers: AttemptAnswers = Object.fromEntries(next);
  return { answers };
}

export interface Graded {
  output: GradeOutput;
  /** `test_results.score` — butun ball, pastga yaxlitlangan (eski ekranlar). */
  score: number;
  scoreMilli: bigint;
  sectionScores: TestSectionScore[];
  /** `test_attempts.result` (jsonb): bigint — satr. */
  resultJson: Record<string, unknown>;
}

const whole = (milli: bigint): number => Number(milli / 1000n);

const jsonSafe = (value: unknown): unknown =>
  JSON.parse(JSON.stringify(value, (_k, v: unknown) => (typeof v === 'bigint' ? String(v) : v)));

export function gradeTest(
  test: Pick<TestRow, 'onlineSections' | 'scale'>,
  keys: readonly { q: number; expected: ExpectedAnswer }[],
  answers: AttemptAnswers,
): Graded {
  const output = gradeAttempt({
    sections: toDomainSections(test.onlineSections),
    keys: new Map(keys.map((k) => [k.q, k.expected])),
    answers: new Map(Object.entries(answers).map(([q, v]) => [Number(q), v])),
    scale: test.scale as Scale,
  });
  return {
    output,
    score: whole(output.rawMilli),
    scoreMilli: output.rawMilli,
    sectionScores: output.sections.map((s) => ({ sectionName: s.id, score: whole(s.rawMilli) })),
    resultJson: jsonSafe(output) as Record<string, unknown>,
  };
}

/** Saqlangan `result` (jsonb) → o'quvchiga qisqa natija (savollar bo'yicha emas — kalit oshkor bo'lmaydi). */
export function scoreView(result: unknown): AttemptScoreView | null {
  if (!result || typeof result !== 'object') return null;
  const r = result as Record<string, unknown>;
  return {
    rawMilli: String(r['rawMilli']),
    maxMilli: String(r['maxMilli']),
    percent: Number(r['percent']),
    scaled: r['scaled'] === null ? null : Number(r['scaled']),
    grade: (r['grade'] as string | null) ?? null,
    correct: Number(r['correct']),
    wrong: Number(r['wrong']),
    blank: Number(r['blank']),
  };
}

/**
 * T-275 (M-STU-08): to'g'ri javoblarni ko'rsatish mumkinmi. Faqat tugagan urinish (`submitted`/`expired`) va:
 * `after_submit` — doim; `after_close` (standart) — test yopilgandan keyin; `never` — hech qachon.
 */
export function canReveal(
  settings: Partial<OnlineTestSettings>,
  attemptStatus: string,
  testState: OnlineTestState,
): boolean {
  if (attemptStatus !== 'submitted' && attemptStatus !== 'expired') return false;
  switch (settings.reveal ?? 'after_close') {
    case 'after_submit':
      return true;
    case 'after_close':
      return testState === 'closed';
    default:
      return false;
  }
}

/** Kalitdagi javobni o'quvchiga ko'rsatish matni (variantlar «/» bilan). */
export function expectedText(e: ExpectedAnswer): string | null {
  switch (e.t) {
    case 'choice':
      return 'any' in e ? e.any.join('/') : e.v;
    case 'numeric':
      return String(e.v);
    case 'text':
      return e.any.join(' / ');
    default:
      return null;
  }
}

/**
 * Savollar bo'yicha ko'rib chiqish: holatlar saqlangan `result`dan (urinish baholangan kalit versiyasi), to'g'ri
 * javob — hozirgi kalitdan. Kalit versiyasi eskirgan bo'lsa (qayta baholash hali tugamagan) — null: holat va
 * javob bir-biriga zid bo'lmasin.
 */
export function buildReview(input: {
  result: unknown;
  attemptKeyVersion: number | null;
  testKeyVersion: number;
  keys: readonly { q: number; expected: ExpectedAnswer }[];
  answers: AttemptAnswers;
}): AttemptReviewItem[] | null {
  const { result, attemptKeyVersion, testKeyVersion, keys, answers } = input;
  if ((attemptKeyVersion ?? 0) < testKeyVersion) return null;
  const per = (result as { perQuestion?: unknown } | null)?.perQuestion;
  if (!Array.isArray(per)) return null;
  const expected = new Map(keys.map((k) => [k.q, k.expected]));
  return per
    .map((p: { q: number; state: AttemptReviewItem['state'] }) => {
      const e = expected.get(p.q);
      const raw = answers[String(p.q)]?.trim();
      return {
        q: p.q,
        answer: raw ? raw : null,
        correct: p.state === 'void' || !e ? null : expectedText(e),
        state: p.state,
      };
    })
    .sort((a, b) => a.q - b.q);
}

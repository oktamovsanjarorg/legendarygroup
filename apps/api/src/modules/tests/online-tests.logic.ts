import type {
  ExpectedAnswer,
  OnlineSection,
  OnlineTestSettings,
  OnlineTestState,
  SetAnswerKeyRequest,
} from '@lg/contracts';
import { LETTERS, parseKey, type Section, validateSections } from '@lg/domain';

/** T-272: ustoz API'ning sof qismi (DB'siz): bo'limlar, eng ko'p ball, holat, kalit. */

/** Bo'limlar berilmasa — bitta bo'lim, har savol 1 ball. */
export const defaultSections = (questionCount: number): OnlineSection[] => [
  { id: 'all', from: 1, to: questionCount, pointsMilli: '1000' },
];

export const toDomainSections = (sections: readonly OnlineSection[]): Section[] =>
  sections.map((s) => ({
    id: s.id,
    from: s.from,
    to: s.to,
    pointsMilli: BigInt(s.pointsMilli),
    ...(s.penaltyMilli ? { penaltyMilli: BigInt(s.penaltyMilli) } : {}),
  }));

/** Bo'sh — to'g'ri; aks holda aniq xatolar (qaysi savollar). */
export const sectionErrors = (sections: readonly OnlineSection[], questionCount: number) =>
  validateSections(toDomainSections(sections), questionCount);

/**
 * `tests.max_score` (butun, eski ekranlar uchun): bo'limlar ballari yig'indisi, yuqoriga yaxlitlangan.
 * Aniq ball — `score_milli` (BR-41).
 */
export function maxScoreOf(sections: readonly OnlineSection[]): number {
  const milli = sections.reduce(
    (a, s) => a + BigInt(s.to - s.from + 1) * BigInt(s.pointsMilli),
    0n,
  );
  return Math.max(1, Number((milli + 999n) / 1000n));
}

export function stateOf(settings: Partial<OnlineTestSettings>, now: Date): OnlineTestState {
  if (!settings.opensAt) return 'draft';
  if (settings.closesAt && Date.parse(settings.closesAt) <= now.getTime()) return 'closed';
  return Date.parse(settings.opensAt) > now.getTime() ? 'scheduled' : 'open';
}

export type KeyResult = { answers: (ExpectedAnswer | null)[] } | { errors: string[] };

function choiceErrors(answers: readonly (ExpectedAnswer | null)[], variants: number): string[] {
  const allowed = LETTERS.slice(0, variants);
  return answers.flatMap((a, i) => {
    if (a?.t !== 'choice') return [];
    const letters = 'v' in a ? [a.v] : a.any;
    const bad = letters.filter((l) => !allowed.includes(l));
    return bad.length
      ? [`${i + 1}-savol: «${bad.join(', ')}» variant yoʻq (a–${allowed.at(-1)}).`]
      : [];
  });
}

/**
 * Kalit so'rovi → savollar bo'yicha javoblar (BR-44): matn domen parseri bilan, aniq javoblar esa savollar soni
 * va variant chegarasi bo'yicha tekshiriladi.
 */
export function keyFromRequest(
  req: SetAnswerKeyRequest,
  questionCount: number,
  variants: number,
): KeyResult {
  if ('text' in req) {
    const parsed = parseKey(req.text, questionCount, variants);
    if (parsed.errors.length) return { errors: parsed.errors };
    return { answers: parsed.letters.map((v) => (v ? { t: 'choice', v } : null)) };
  }
  if (req.answers.length !== questionCount)
    return {
      errors: [`Kalitda ${req.answers.length} ta javob, testda ${questionCount} ta savol.`],
    };
  const errors = choiceErrors(req.answers, variants);
  return errors.length ? { errors } : { answers: req.answers };
}

import { KEY_LIMITS } from './key.js';
import {
  normalizeChoice,
  normalizeText,
  numericMatch,
  parseNumber,
  type Rational,
} from './normalize.js';

/**
 * T-270 BR-41…BR-44: onlayn test baholash (utest `01 §3–§5`). Sof funksiya; ball — millipoint (`bigint`, ball × 1000),
 * float yo'q: DTM 3.1 × 30 aniq 93.000.
 */
export type Expected =
  | { t: 'choice'; v: string }
  | { t: 'choice'; any: string[] }
  | { t: 'numeric'; v: number | string; tol?: number | string; tolPct?: number | string }
  | { t: 'text'; any: string[]; norm?: 'uz' | 'uz+cyr'; ignoreSpaces?: boolean }
  | { t: 'void' };

export interface Section {
  id: string;
  /** Savol oralig'i, ikkala chegara kiradi (1-dan). */
  from: number;
  to: number;
  /** To'g'ri javob bali, millipoint (DTM: 3100n). */
  pointsMilli: bigint;
  /** Noto'g'ri javob jarimasi, millipoint; bo'sh javobga jarima yo'q (BR-42). */
  penaltyMilli?: bigint;
}

export type Scale = 'percent' | 'five_point' | 'dtm189' | 'none';
export type QuestionState = 'correct' | 'wrong' | 'blank' | 'void';

export interface GradeInput {
  sections: readonly Section[];
  keys: ReadonlyMap<number, Expected>;
  answers: ReadonlyMap<number, string | null | undefined>;
  scale: Scale;
  /** five_point chegaralari, foiz: [5, 4, 3] uchun; standart 86 / 71 / 56. */
  fivePoint?: readonly [number, number, number];
}

export interface SectionResult {
  id: string;
  correct: number;
  wrong: number;
  blank: number;
  rawMilli: bigint;
  maxMilli: bigint;
  /** Foiz, bir xona aniqlikda (87.5). */
  percent: number;
}

export interface GradeOutput {
  perQuestion: { q: number; state: QuestionState; pointsMilli: bigint; maxMilli: bigint }[];
  sections: SectionResult[];
  correct: number;
  wrong: number;
  blank: number;
  rawMilli: bigint;
  maxMilli: bigint;
  percent: number;
  /** percent / dtm189 — ball; five_point — foiz; none — null. */
  scaled: number | null;
  grade: string | null;
}

function sectionErrors(s: Section, next: number): string[] {
  const out: string[] = [];
  if (s.from > s.to) out.push(`«${s.id}» boʻlimida boshi oxiridan katta.`);
  else if (s.from < next)
    out.push(`«${s.id}» boʻlimi oldingisi bilan ustma-ust tushadi (${s.from}).`);
  else if (s.from > next) out.push(`${next}–${s.from - 1} savollar hech bir boʻlimda yoʻq.`);
  if (s.pointsMilli < 0n || s.pointsMilli > 100_000n) out.push(`«${s.id}» boʻlimida ball 0–100.`);
  return out;
}

/** BR-44/§9 #19–20: bo'limlar 1..N ni bo'shliqsiz va ustma-ust tushmasdan qoplashi shart. */
export function validateSections(sections: readonly Section[], questionCount: number): string[] {
  if (questionCount < KEY_LIMITS.minQuestions || questionCount > KEY_LIMITS.maxQuestions) {
    return [
      `Savollar soni ${KEY_LIMITS.minQuestions}–${KEY_LIMITS.maxQuestions} oraligʻida boʻlsin.`,
    ];
  }
  if (sections.length === 0 || sections.length > KEY_LIMITS.maxSections) {
    return [`Boʻlimlar soni 1–${KEY_LIMITS.maxSections} ta boʻlsin.`];
  }
  const errors: string[] = [];
  const sorted = [...sections].sort((a, b) => a.from - b.from);
  let next = 1;
  for (const s of sorted) {
    errors.push(...sectionErrors(s, next));
    next = Math.max(next, s.to + 1);
  }
  if (next <= questionCount)
    errors.push(`${next}–${questionCount} savollar hech bir boʻlimda yoʻq.`);
  if (next > questionCount + 1) errors.push(`Boʻlimlar ${questionCount} ta savoldan oshib ketdi.`);
  return errors;
}

const rational = (v: number | string | undefined): Rational | undefined =>
  v === undefined ? undefined : (parseNumber(v) ?? undefined);

/** Javob kalitga mosmi (bo'sh va void bu yerga kelmaydi). */
export function matches(expected: Exclude<Expected, { t: 'void' }>, raw: string): boolean {
  switch (expected.t) {
    case 'choice': {
      const got = normalizeChoice(raw);
      const ok = 'any' in expected ? expected.any : [expected.v];
      return got !== null && ok.some((x) => normalizeChoice(x) === got);
    }
    case 'numeric': {
      const x = parseNumber(raw);
      const v = parseNumber(expected.v);
      if (!x || !v) return false;
      return numericMatch(x, v, { abs: rational(expected.tol), pct: rational(expected.tolPct) });
    }
    case 'text': {
      const o = { cyr: expected.norm === 'uz+cyr', ignoreSpaces: expected.ignoreSpaces };
      const got = normalizeText(raw.slice(0, KEY_LIMITS.maxTextAnswerLen), o);
      return got !== '' && expected.any.some((x) => normalizeText(x, o) === got);
    }
  }
}

function questionState(
  expected: Expected | undefined,
  raw: string | null | undefined,
): QuestionState {
  if (expected?.t === 'void') return 'void';
  if (raw === null || raw === undefined || raw.trim() === '') return 'blank';
  if (!expected) return 'wrong';
  return matches(expected, raw) ? 'correct' : 'wrong';
}

/** Bir xona aniqlikdagi foiz: round(raw / max × 100, 1), bigint'da. */
export function percentOf(rawMilli: bigint, maxMilli: bigint): number {
  if (maxMilli <= 0n) return 0;
  const tenths = (rawMilli * 2000n + maxMilli) / (2n * maxMilli); // yarmidan yuqoriga
  return Number(tenths) / 10;
}

/** Bo'lim natijasi; `net` — jarimalar bilan, qisilmagan (umumiy yig'indi shundan qisiladi). */
function gradeSection(
  s: Section,
  input: GradeInput,
  out: GradeOutput['perQuestion'],
): SectionResult & { net: bigint } {
  const r: SectionResult = {
    id: s.id,
    correct: 0,
    wrong: 0,
    blank: 0,
    rawMilli: 0n,
    maxMilli: 0n,
    percent: 0,
  };
  for (let q = s.from; q <= s.to; q++) {
    const state = questionState(input.keys.get(q), input.answers.get(q));
    const points =
      state === 'correct' || state === 'void'
        ? s.pointsMilli
        : state === 'wrong'
          ? -(s.penaltyMilli ?? 0n)
          : 0n;
    if (state === 'correct' || state === 'void') r.correct++;
    else r[state]++;
    r.rawMilli += points;
    r.maxMilli += s.pointsMilli;
    out.push({ q, state, pointsMilli: points, maxMilli: s.pointsMilli });
  }
  const net = r.rawMilli;
  if (r.rawMilli < 0n) r.rawMilli = 0n;
  r.percent = percentOf(r.rawMilli, r.maxMilli);
  return { ...r, net };
}

function scaleOf(input: GradeInput, rawMilli: bigint, percent: number) {
  switch (input.scale) {
    case 'percent':
      return { scaled: percent, grade: null };
    case 'dtm189':
      return { scaled: Number((rawMilli + 50n) / 100n) / 10, grade: null };
    case 'five_point': {
      const [five, four, three] = input.fivePoint ?? [86, 71, 56];
      const grade = percent >= five ? '5' : percent >= four ? '4' : percent >= three ? '3' : '2';
      return { scaled: percent, grade };
    }
    case 'none':
      return { scaled: null, grade: null };
  }
}

/**
 * Urinishni baholash. Kalitdan ortiq javoblar e'tiborsiz, yetishmagani — bo'sh. Bo'sh — 0, jarima yo'q;
 * void — hammaga to'liq ball; yig'indi 0 dan past emas (BR-42).
 */
export function gradeAttempt(input: GradeInput): GradeOutput {
  const perQuestion: GradeOutput['perQuestion'] = [];
  const sorted = [...input.sections].sort((a, b) => a.from - b.from);
  const graded = sorted.map((s) => gradeSection(s, input, perQuestion));
  const sections = graded.map(({ net: _net, ...s }) => s);
  const count = (k: 'correct' | 'wrong' | 'blank') => sections.reduce((a, s) => a + s[k], 0);
  const net = graded.reduce((a, s) => a + s.net, 0n);
  const rawMilli = net < 0n ? 0n : net;
  const maxMilli = sections.reduce((a, s) => a + s.maxMilli, 0n);
  const percent = percentOf(rawMilli, maxMilli);
  return {
    perQuestion,
    sections,
    correct: count('correct'),
    wrong: count('wrong'),
    blank: count('blank'),
    rawMilli,
    maxMilli,
    percent,
    ...scaleOf(input, rawMilli, percent),
  };
}

/** Ball (millipoint) → ko'rsatish uchun son: 93000n → 93, 3100n → 3.1. */
export const fromMilli = (milli: bigint): number => Number(milli) / 1000;

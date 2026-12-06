import type { TestSection, TestSectionScore } from '@lg/contracts';
import type { UtestAttempt, UtestSection } from './utest.schema.js';

/**
 * utest natijasi → LG shkalasi (ADR 0010, Q-128). Sof funksiyalar.
 *
 * LG bali butun son (BR-34), utest'da esa kasr bo'lishi mumkin (DTM: 3.1 ball). Shuning uchun:
 * maks. = `ceil`, o'quvchi bali = yarimi yuqoriga yaxlitlangan va 0..maks. oralig'iga qisilgan.
 * Ikkalasi ham millida hisoblanadi — `92.5` float xatosi bilan `92.49999` bo'lib qolmasin.
 */
const MILLI = 1000;
const toMilli = (x: number): number => Math.round(x * MILLI);

/** Yarimi yuqoriga: 92.5 → 93, 92.499 → 92. */
export function roundScore(x: number): number {
  return Math.floor((toMilli(x) + MILLI / 2) / MILLI);
}

export function ceilScore(x: number): number {
  return Math.ceil(toMilli(x) / MILLI);
}

const NAME_MAX = 50;

/** Bo'lim nomi: utest sarlavhasi yoki «1–30-savollar»; takror — «(2)» (LG'da nom kalit). */
export function sectionNames(sections: readonly Pick<UtestSection, 'title' | 'fromQ' | 'toQ'>[]) {
  const seen = new Map<string, number>();
  return sections.map((s) => {
    const base = (s.title?.trim() || `${s.fromQ}–${s.toQ}-savollar`).slice(0, NAME_MAX - 4);
    const n = (seen.get(base) ?? 0) + 1;
    seen.set(base, n);
    return n === 1 ? base : `${base} (${n})`;
  });
}

export interface LgTestShape {
  maxScore: number;
  sections: TestSection[];
}

/** Maks. ball kamida 1 (`tests_max_score_check`); maks. 0 bo'lgan bo'lim LG'ga o'tmaydi. */
export function toLgShape(test: { maxScore: number; sections: readonly UtestSection[] }) {
  const names = sectionNames(test.sections);
  const sections: TestSection[] = test.sections
    .map((s, i) => ({ name: names[i] ?? '', maxScore: ceilScore(s.max) }))
    .filter((s) => s.maxScore > 0);
  // Bitta bo'lim — butun testning o'zi: alohida ko'rsatish ma'no bermaydi.
  return {
    maxScore: Math.max(1, ceilScore(test.maxScore)),
    sections: sections.length > 1 ? sections : [],
  } satisfies LgTestShape;
}

export interface MappedResult {
  studentId: string;
  score: number;
  sectionScores: TestSectionScore[];
}

const clamp = (x: number, max: number) => Math.min(max, Math.max(0, x));

function sectionScores(attempt: UtestAttempt, shape: LgTestShape): TestSectionScore[] {
  if (shape.sections.length === 0) return [];
  const names = sectionNames(attempt.sections);
  const limits = new Map(shape.sections.map((s) => [s.name, s.maxScore]));
  return attempt.sections.flatMap((s, i) => {
    const name = names[i] ?? '';
    const max = limits.get(name);
    return max === undefined ? [] : [{ sectionName: name, score: clamp(roundScore(s.raw), max) }];
  });
}

/**
 * Telegram ID bo'yicha moslash. Guruhda yo'q (yoki botga ulanmagan) o'quvchi — `unmatched`
 * (faqat ism; Telegram ID javobga chiqmaydi). Bitta Telegram ID ikki marta kelmaydi (utest
 * `keepByPolicy`), lekin kelsa — birinchisi.
 */
export function mapAttempts(
  attempts: readonly UtestAttempt[],
  studentsByTelegram: ReadonlyMap<string, string>,
  shape: LgTestShape,
): { results: MappedResult[]; unmatched: { name: string }[] } {
  const results: MappedResult[] = [];
  const unmatched: { name: string }[] = [];
  const used = new Set<string>();
  for (const a of attempts) {
    const studentId = studentsByTelegram.get(String(a.telegramId));
    if (studentId === undefined) {
      unmatched.push({ name: a.name });
      continue;
    }
    if (used.has(studentId)) continue;
    used.add(studentId);
    results.push({
      studentId,
      score: clamp(roundScore(a.rawScore), shape.maxScore),
      sectionScores: sectionScores(a, shape),
    });
  }
  return { results, unmatched };
}

/** Natija o'zgarmagan bo'lsa yozilmaydi — `version` behuda oshmaydi (cron har 15 daqiqada). */
export function sameResult(
  a: { score: number; sectionScores: readonly TestSectionScore[] },
  b: { score: number; sectionScores: readonly TestSectionScore[] },
): boolean {
  if (a.score !== b.score || a.sectionScores.length !== b.sectionScores.length) return false;
  return a.sectionScores.every(
    (s, i) =>
      s.sectionName === b.sectionScores[i]?.sectionName && s.score === b.sectionScores[i]?.score,
  );
}

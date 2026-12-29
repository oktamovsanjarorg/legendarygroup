import type { GuardianHardQuestion, GuardianTestResult, GuardianTestSection } from '@lg/contracts';
import { analyzeItems, type QuestionState } from '@lg/domain';
import { scoreView } from './attempts.logic.js';
import { toAnalysisAttempt } from './test-analysis.service.js';

/**
 * Guruh oʻrtachasi (bir xona, BR-41) — yopilgan urinishlar foizlarining oʻrtachasi; ikkitadan kam boʻlsa `null`
 * (yolgʻiz natija bilan solishtirish maʼnosiz). Faqat koʻrsatish uchun, pul emas.
 */
export function groupAverage(results: readonly unknown[]): number | null {
  const percents = results.flatMap((r) => {
    const p = scoreView(r)?.percent;
    return p === undefined || Number.isNaN(p) ? [] : [p];
  });
  if (percents.length < 2) return null;
  return Math.round((percents.reduce((a, b) => a + b, 0) / percents.length) * 10) / 10;
}

interface StoredSection {
  id?: unknown;
  correct?: unknown;
  wrong?: unknown;
  blank?: unknown;
  percent?: unknown;
}

function sectionsOf(result: unknown): GuardianTestSection[] {
  const list = (result as { sections?: StoredSection[] } | null)?.sections;
  if (!Array.isArray(list)) return [];
  return list.map((s) => ({
    id: String(s.id),
    correct: Number(s.correct),
    wrong: Number(s.wrong),
    blank: Number(s.blank),
    percent: Number(s.percent),
  }));
}

function statesOf(result: unknown): Map<number, QuestionState> {
  const per = (result as { perQuestion?: { q: number; state: QuestionState }[] } | null)
    ?.perQuestion;
  return new Map((Array.isArray(per) ? per : []).map((p) => [p.q, p.state]));
}

export interface ChildResultInput {
  test: { id: string; title: string; date: string; questionCount: number | null };
  own: { result: unknown };
  /** Testning barcha yopilgan urinishlari (farzandniki ham). */
  all: readonly { result: unknown; answers: Record<string, string | null> }[];
  voided: ReadonlySet<number>;
  closed: boolean;
}

/** T-261 (MG-03): farzandning onlayn test natijasi; oʻrin hisoblanmaydi (Q-42), kalit qaytmaydi. */
export function childTestResult(i: ChildResultInput): GuardianTestResult | null {
  const score = scoreView(i.own.result);
  if (!score) return null;
  const attempts = i.all.flatMap((a) => toAnalysisAttempt(a.result, a.answers) ?? []);
  const analysis = analyzeItems(attempts, i.test.questionCount ?? 0, i.voided);
  const own = statesOf(i.own.result);
  const pct = new Map(analysis.questions.map((q) => [q.q, q.correctPct]));
  const hardest: GuardianHardQuestion[] = i.closed
    ? analysis.hardest.map((q) => ({
        q,
        correctPct: pct.get(q) ?? 0,
        state: own.get(q) ?? 'blank',
      }))
    : [];
  return {
    testId: i.test.id,
    title: i.test.title,
    date: i.test.date,
    percent: score.percent,
    rawMilli: score.rawMilli,
    maxMilli: score.maxMilli,
    scaled: score.scaled,
    grade: score.grade,
    correct: score.correct,
    wrong: score.wrong,
    blank: score.blank,
    sections: sectionsOf(i.own.result),
    groupAverage: groupAverage(i.all.map((a) => a.result)),
    participants: i.all.length,
    hardest,
    closed: i.closed,
  };
}

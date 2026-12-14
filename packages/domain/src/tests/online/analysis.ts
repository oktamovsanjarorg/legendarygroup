import type { QuestionState } from './grade.js';
import { normalizeChoice } from './normalize.js';

/** Bitta yopilgan urinish: savollar holati (baholashdan) va xom javoblar. */
export interface AnalysisAttempt {
  /** Umumiy ball (millipoint): yuqori/quyi guruhga ajratish uchun. */
  rawMilli: bigint;
  states: ReadonlyMap<number, QuestionState>;
  answers: ReadonlyMap<number, string>;
}

export interface QuestionAnalysis {
  q: number;
  /** Bekor qilingan savol: tahlilga kirmaydi, «eng qiyin»da yo'q. */
  void: boolean;
  /** Qiyinlik: to'g'ri javob berganlar ulushi, 0..100 (butun). */
  correctPct: number;
  blankPct: number;
  /**
   * Diskriminatsiya: yuqori 27% dagi to'g'ri ulushi − quyi 27% dagi, −1..1 (2 xona). Kam topshiruvchida
   * (har guruhda 1 kishidan kam) — null.
   */
  discrimination: number | null;
  /** Belgilangan variantlar soni (a..f); variant bo'lmagan javoblar `other`. */
  options: Record<string, number>;
}

export interface ItemAnalysis {
  attempts: number;
  questions: QuestionAnalysis[];
  /** Eng qiyin 5 savol: to'g'ri ulushi eng past (teng bo'lsa diskriminatsiya pastroq, keyin raqam). */
  hardest: number[];
}

const GROUP_SHARE = 0.27;
const pct = (n: number, of: number) => (of ? Math.round((n / of) * 100) : 0);
const share = (list: readonly AnalysisAttempt[], q: number) =>
  list.length ? list.filter((a) => a.states.get(q) === 'correct').length / list.length : 0;

function options(attempts: readonly AnalysisAttempt[], q: number): Record<string, number> {
  const out: Record<string, number> = {};
  for (const a of attempts) {
    const raw = a.answers.get(q);
    if (raw === undefined || raw.trim() === '') continue;
    const key = normalizeChoice(raw) ?? 'other';
    out[key] = (out[key] ?? 0) + 1;
  }
  return out;
}

/**
 * FR-TST-6: savol tahlili (sof funksiya). Klassik test nazariyasi: qiyinlik — to'g'ri ulushi, diskriminatsiya —
 * yuqori va quyi 27% guruhlar farqi; chalg'ituvchilar — variantlar taqsimoti.
 */
export function analyzeItems(
  attempts: readonly AnalysisAttempt[],
  questionCount: number,
  voided: ReadonlySet<number>,
): ItemAnalysis {
  const ranked = [...attempts].sort((a, b) =>
    a.rawMilli < b.rawMilli ? 1 : a.rawMilli > b.rawMilli ? -1 : 0,
  );
  const size = Math.floor(ranked.length * GROUP_SHARE);
  const upper = ranked.slice(0, size);
  const lower = ranked.slice(ranked.length - size);
  const questions = Array.from({ length: questionCount }, (_, i): QuestionAnalysis => {
    const q = i + 1;
    const correct = attempts.filter((a) => a.states.get(q) === 'correct').length;
    const blank = attempts.filter((a) => a.states.get(q) === 'blank').length;
    return {
      q,
      void: voided.has(q),
      correctPct: pct(correct, attempts.length),
      blankPct: pct(blank, attempts.length),
      discrimination: size ? Math.round((share(upper, q) - share(lower, q)) * 100) / 100 : null,
      options: options(attempts, q),
    };
  });
  const hardest = questions
    .filter((x) => !x.void && attempts.length > 0)
    .sort(
      (a, b) =>
        a.correctPct - b.correctPct ||
        (a.discrimination ?? 0) - (b.discrimination ?? 0) ||
        a.q - b.q,
    )
    .slice(0, 5)
    .map((x) => x.q);
  return { attempts: attempts.length, questions, hardest };
}

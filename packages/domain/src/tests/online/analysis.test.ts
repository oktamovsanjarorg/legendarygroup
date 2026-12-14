import { describe, expect, it } from 'vitest';
import { type AnalysisAttempt, analyzeItems } from './analysis.js';
import type { QuestionState } from './grade.js';

/** `answers`: har savolga javob ('' — bo'sh); `key`: to'g'ri javoblar. */
function attempt(answers: string, key: string): AnalysisAttempt {
  const states = new Map<number, QuestionState>();
  const raw = new Map<number, string>();
  let score = 0n;
  [...answers].forEach((ch, i) => {
    const q = i + 1;
    if (ch === '-') {
      states.set(q, 'blank');
      return;
    }
    raw.set(q, ch);
    const ok = ch === key[i];
    if (ok) score += 1000n;
    states.set(q, ok ? 'correct' : 'wrong');
  });
  return { rawMilli: score, states, answers: raw };
}

describe('FR-TST-6 savol tahlili', () => {
  const key = 'abcdab';
  const list = [
    'abcdab', // 6
    'abcdaa', // 5
    'abcdba', // 4
    'abccba', // 3
    'abddba', // 2
    'aaddb-', // 1
    'bbddb-', // 1
    'ba-dbc', // 0... 'd' 4-savol to'g'ri → 1
    'ccbbcc', // 0
    'dddbcc', // 0... 'd' 4-savol? key[3]='d' → 1
  ].map((a) => attempt(a, key));
  const r = analyzeItems(list, 6, new Set());

  it("qiyinlik — to'g'ri ulushi, bo'sh ulushi, variantlar taqsimoti", () => {
    expect(r.attempts).toBe(10);
    const q1 = r.questions[0]!;
    expect(q1.correctPct).toBe(60);
    expect(q1.options).toEqual({ a: 6, b: 2, c: 1, d: 1 });
    expect(r.questions[5]!.blankPct).toBe(20);
  });

  it('diskriminatsiya: yuqori va quyi 27% (bu yerda 2 tadan) farqi; kuchlilar bilgan savolda musbat', () => {
    // Yuqori 2: abcdab, abcdaa → 1-savol 100%; quyi 2: ccbbcc, dddbcc → 0% → 1
    expect(r.questions[0]!.discrimination).toBe(1);
  });

  it("eng qiyin 5: to'g'ri ulushi eng pastdan; bekor qilingan savol kirmaydi", () => {
    expect(r.hardest).toHaveLength(5);
    expect(r.hardest[0]).toBe(6);
    const voided = analyzeItems(list, 6, new Set([6]));
    expect(voided.hardest).not.toContain(6);
    expect(voided.questions[5]!.void).toBe(true);
  });

  it("kam topshiruvchida diskriminatsiya yo'q (null), bo'sh ro'yxatda eng qiyin yo'q", () => {
    expect(analyzeItems(list.slice(0, 3), 6, new Set()).questions[0]!.discrimination).toBeNull();
    expect(analyzeItems([], 6, new Set()).hardest).toEqual([]);
  });
});

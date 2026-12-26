import { RASCH_MIN_ATTEMPTS, type TestRaschView } from '@lg/contracts';
import { raschScores, type QuestionState } from '@lg/domain';
import { Inject, Injectable } from '@nestjs/common';
import type { RequestUser } from '../auth/index.js';
import { AttemptsRepository } from './attempts.repository.js';
import { TestAccessService } from './test-access.service.js';

/** Saqlangan natijadan savol holatlari → 1/0 qator (bekor qilingan — to'g'ri; bo'sh — noto'g'ri). */
export function toRow(result: unknown, count: number): (0 | 1)[] | null {
  const per = (result as { perQuestion?: { q: number; state: QuestionState }[] } | null)
    ?.perQuestion;
  if (!Array.isArray(per)) return null;
  const row: (0 | 1)[] = Array.from({ length: count }, () => 0);
  for (const p of per)
    if (p.q >= 1 && p.q <= count)
      row[p.q - 1] = p.state === 'correct' || p.state === 'void' ? 1 : 0;
  return row;
}

/**
 * T-281 (F-08): Rasch standart ball va daraja. Faqat yopilgan urinishlar, kamida 15 ta; `test.manage` + guruh doirasi.
 * Hisob saqlanmaydi (har so'rovda qayta, sof funksiya) — `test_results` ga tegilmaydi.
 */
@Injectable()
export class TestRaschService {
  constructor(
    @Inject(AttemptsRepository) private readonly attempts: AttemptsRepository,
    @Inject(TestAccessService) private readonly access: TestAccessService,
  ) {}

  async compute(actor: RequestUser, testId: string): Promise<TestRaschView> {
    const { test, limit } = await this.access.loadOnline(actor, testId);
    const count = test.questionCount ?? 0;
    const rows = (await this.attempts.finishedWithNames(testId)).flatMap((r) => {
      const row = toRow(r.result, count);
      return row ? [{ ...r, row }] : [];
    });
    const base = { testId, attempts: rows.length, needed: RASCH_MIN_ATTEMPTS };
    const out = raschScores(rows.map((r) => r.row));
    if (!out) return { ...base, ready: false, students: [] };
    // Hisob hamma urinishlardan, roʻyxatda esa ustozga faqat oʻz guruhlari oʻquvchilari.
    const own = limit && (await this.attempts.finishedWithNames(testId, limit));
    const seen = own && new Set(own.map((r) => r.studentId));
    const students = rows
      .map((r, i) => ({
        studentId: r.studentId,
        studentName: r.studentName,
        standardScore: out.standardScore[i] as number,
        level: out.level[i] ?? null,
      }))
      .filter((s) => !seen || seen.has(s.studentId))
      .sort((a, b) => b.standardScore - a.standardScore);
    return { ...base, ready: true, students };
  }
}

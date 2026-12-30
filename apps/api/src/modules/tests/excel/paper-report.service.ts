import type { TestRaschView } from '@lg/contracts';
import type { TestRow } from '@lg/db';
import { Inject, Injectable } from '@nestjs/common';
import type { RequestUser } from '../../auth/index.js';
import { scoreView } from '../attempts.logic.js';
import { AttemptsRepository } from '../attempts.repository.js';
import { TestAnalysisService } from '../test-analysis.service.js';
import { TestRaschService } from '../test-rasch.service.js';

export interface PaperReport {
  questionCount: number;
  /** Oʻquvchi → toʻgʻri javoblar soni. */
  correct: Map<string, number>;
  rasch: TestRaschView;
  /** Eng qiyin savollar: raqami va necha foiz oʻquvchi topgani. */
  hardest: { q: number; percent: number }[];
}

/** T-586: Exceldan kelgan savolli test natijasi — Rasch va savollar tahlili onlayn testdagi hisobdan (BR-53). */
@Injectable()
export class PaperReportService {
  constructor(
    @Inject(AttemptsRepository) private readonly attempts: AttemptsRepository,
    @Inject(TestRaschService) private readonly rasch: TestRaschService,
    @Inject(TestAnalysisService) private readonly analysis: TestAnalysisService,
  ) {}

  /** Umumiy balli yoki onlayn yechilgan testda — `null`. */
  async of(
    actor: RequestUser,
    test: Pick<TestRow, 'id' | 'mode' | 'settings' | 'questionCount'>,
  ): Promise<PaperReport | null> {
    if (test.mode !== 'online' || !test.settings.paper) return null;
    const [rasch, analysis, rows] = await Promise.all([
      this.rasch.compute(actor, test.id),
      this.analysis.analyze(actor, test.id),
      this.attempts.finishedWithNames(test.id),
    ]);
    const percent = new Map(analysis.questions.map((q) => [q.q, q.correctPct]));
    return {
      questionCount: test.questionCount ?? 0,
      correct: new Map(rows.map((r) => [r.studentId, scoreView(r.result)?.correct ?? 0])),
      rasch,
      hardest: analysis.hardest.map((q) => ({ q, percent: percent.get(q) ?? 0 })),
    };
  }
}

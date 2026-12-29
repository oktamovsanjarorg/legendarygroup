import { type Database, testAttempts, type TestRow, type Transaction } from '@lg/db';
import { RASCH_SUBJECTS, raschScores, subjectOfGroups, type SubjectMatch } from '@lg/domain';
import { Inject, Injectable, type OnModuleInit } from '@nestjs/common';
import { and, asc, eq, inArray, isNull } from 'drizzle-orm';
import { DB_TOKEN } from '../../common/db/db.tokens.js';
import { EventHandlers } from '../outbox/index.js';
import { toRow } from './rasch.logic.js';
import { TestTargetsRepository } from './test-targets.repository.js';
import { TestsRepository } from './tests.repository.js';

/**
 * T-541 (BR-53): topshirgandagi ball saqlanadi — keyin kelgan natijalar savol qiyinligini oʻzgartirsa ham
 * oʻquvchining bali pasaymaydi. Idempotent: faqat hali saqlanmaganlar yoziladi. Ball `test_results` va reytingga
 * tegmaydi, shuning uchun audit yozuvi yoʻq (urinishning oʻzi `test.attempt.submit` / `test.paper.enter` da).
 */
@Injectable()
export class RaschKeepService implements OnModuleInit {
  constructor(
    @Inject(EventHandlers) private readonly events: EventHandlers,
    @Inject(DB_TOKEN) private readonly db: Database,
    @Inject(TestsRepository) private readonly tests: TestsRepository,
    @Inject(TestTargetsRepository) private readonly targets: TestTargetsRepository,
  ) {}

  onModuleInit(): void {
    this.events.on('OnlineTestAttemptClosed', 'tests.rasch-keep', async (e, tx) => {
      await this.keep(e.payload.testId, tx);
    });
  }

  /** Bir nechta fanli testda (DTM) milliy sertifikat bali yoʻq. */
  async subjectOf(test: TestRow): Promise<SubjectMatch> {
    if (test.scale === 'dtm189') return 'off';
    return subjectOfGroups(await this.targets.subjectSources(test));
  }

  /** Saqlangan ballar soni. */
  async keep(testId: string, exec?: Transaction): Promise<number> {
    if (!exec) return this.db.transaction((tx) => this.keep(testId, tx));
    const test = await this.tests.findTestById(testId);
    if (test?.mode !== 'online' || test.raschVersion === 1) return 0;
    const subject = await this.subjectOf(test);
    if (!subject || subject === 'off') return 0;
    const rows = await exec
      .select()
      .from(testAttempts)
      .where(
        and(
          eq(testAttempts.testId, testId),
          inArray(testAttempts.status, ['submitted', 'expired']),
        ),
      )
      .orderBy(asc(testAttempts.id))
      .for('update');
    // Kalit oʻzgargan: qayta baholash tugagach oʻzi chaqiradi (yarim yangilangan natijadan ball olinmaydi)
    if (rows.some((r) => (r.keyVersion ?? 0) < test.keyVersion)) return 0;
    if (rows.every((r) => r.raschScore !== null)) return 0;
    const marks = rows.flatMap((r) => {
      const row = toRow(r.result, test.questionCount ?? 0);
      return row ? [{ id: r.id, kept: r.raschScore !== null, row }] : [];
    });
    const { score } = raschScores(
      marks.map((x) => x.row),
      RASCH_SUBJECTS[subject].scale,
    );
    const fresh = marks.flatMap((x, i) => (x.kept ? [] : [{ id: x.id, score: score[i] ?? null }]));
    for (const f of fresh)
      await exec
        .update(testAttempts)
        .set({ raschScore: f.score })
        .where(and(eq(testAttempts.id, f.id), isNull(testAttempts.raschScore)));
    return fresh.length;
  }
}

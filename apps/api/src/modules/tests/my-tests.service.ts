import type { MyOnlineTestItem } from '@lg/contracts';
import type { TestAttemptRow, TestRow } from '@lg/db';
import type { Clock } from '@lg/domain';
import { ForbiddenException, Inject, Injectable } from '@nestjs/common';
import { CLOCK_TOKEN } from '../../common/clock/clock.tokens.js';
import type { RequestUser } from '../auth/index.js';
import { StudentScopeService } from '../students/index.js';
import { effectiveDeadline, scoreView } from './attempts.logic.js';
import { AttemptsRepository } from './attempts.repository.js';
import { stateOf } from './online-tests.logic.js';

/** Ochiq testlar tepada (yopilishi yaqini birinchi), keyin rejalashtirilgan, keyin yopilganlar. */
const ORDER: Record<MyOnlineTestItem['state'], number> = { open: 0, scheduled: 1, closed: 2 };

/** T-275 (M-STU-06, FR-TST-3): o'quvchining onlayn testlari — qoralamalarsiz, kalitsiz. */
@Injectable()
export class MyTestsService {
  constructor(
    @Inject(AttemptsRepository) private readonly repo: AttemptsRepository,
    @Inject(StudentScopeService) private readonly scope: StudentScopeService,
    @Inject(CLOCK_TOKEN) private readonly clock: Clock,
  ) {}

  /** `viewed` — xodim koʻrinishida tanlangan oʻquvchi (faqat oʻz doirasida, aks holda 404). */
  async list(user: RequestUser, viewed?: string): Promise<MyOnlineTestItem[]> {
    const studentId = await this.studentOf(user, viewed);
    if (!studentId) throw new ForbiddenException({ code: 'FORBIDDEN' });
    const now = this.clock.now();
    const rows = await this.repo.myTests(studentId, this.clock.today());
    return rows
      .flatMap(({ test, attempt }) => {
        const state = stateOf(test.settings, now);
        return state === 'draft' ? [] : [item(test, attempt, state)];
      })
      .sort((a, b) => ORDER[a.state] - ORDER[b.state] || closing(a) - closing(b));
  }

  private async studentOf(user: RequestUser, viewed?: string): Promise<string | null> {
    if (!viewed || user.role === 'student') return this.scope.studentIdOf(user);
    await this.scope.assertVisible(user, viewed);
    return viewed;
  }
}

const closing = (i: MyOnlineTestItem) => (i.closesAt ? Date.parse(i.closesAt) : Infinity);

function item(
  t: TestRow,
  a: TestAttemptRow | null,
  state: MyOnlineTestItem['state'],
): MyOnlineTestItem {
  return {
    testId: t.id,
    title: t.title,
    date: t.date,
    state,
    opensAt: t.settings.opensAt ?? '',
    closesAt: t.settings.closesAt ?? null,
    timeLimitMin: t.settings.timeLimitMin ?? null,
    questionCount: t.questionCount ?? 0,
    attempt: a && {
      status: a.status,
      deadlineAt:
        a.status === 'started'
          ? (effectiveDeadline(a.deadlineAt, t.settings)?.toISOString() ?? null)
          : null,
      score: a.status === 'started' ? null : scoreView(a.result),
    },
  };
}

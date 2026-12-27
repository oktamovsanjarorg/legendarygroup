import type { OnlineTestView } from '@lg/contracts';
import type { Clock } from '@lg/domain';
import { Inject, Injectable } from '@nestjs/common';
import { CLOCK_TOKEN } from '../../common/clock/clock.tokens.js';
import type { RequestUser } from '../auth/index.js';
import { stateOf } from './online-tests.logic.js';
import { OnlineTestsRepository } from './online-tests.repository.js';
import { type TestAccess, TestAccessService } from './test-access.service.js';
import { TestPublishService } from './test-publish.service.js';
import { targetsView, TestTargetsRepository } from './test-targets.repository.js';

/** Onlayn testning ustoz koʻrinishi (kalitsiz): holat, kimga berilgani, natija ketganmi. */
@Injectable()
export class OnlineTestViewService {
  constructor(
    @Inject(TestAccessService) private readonly access: TestAccessService,
    @Inject(TestTargetsRepository) private readonly targets: TestTargetsRepository,
    @Inject(OnlineTestsRepository) private readonly repo: OnlineTestsRepository,
    @Inject(TestPublishService) private readonly results: TestPublishService,
    @Inject(CLOCK_TOKEN) private readonly clock: Clock,
  ) {}

  /** Yozuvdan keyin ham bazadan qayta oʻqiladi — javob saqlangan holat bilan bir xil. */
  async get(actor: RequestUser, id: string): Promise<OnlineTestView> {
    return this.of(await this.access.loadOnline(actor, id));
  }

  async of({ test: t, visible, limit }: TestAccess): Promise<OnlineTestView> {
    const today = this.clock.today();
    const [keyCount, audience, unsentResults] = await Promise.all([
      this.repo.keyCount(t.id),
      this.targets.audienceCounts([t.id], { from: today, to: today }, limit),
      this.results.hasUnsent(t),
    ]);
    return {
      id: t.id,
      groupId: t.groupId,
      targets: targetsView(visible),
      title: t.title,
      date: t.date,
      mode: 'online',
      questionCount: t.questionCount ?? 0,
      scale: t.scale,
      settings: t.settings,
      sections: t.onlineSections,
      fileId: t.fileId,
      hasQuestions: t.questions.length > 0,
      keyVersion: t.keyVersion,
      keyCount,
      state: stateOf(t.settings, this.clock.now()),
      audience: audience.get(t.id) ?? 0,
      published: t.status === 'published',
      unsentResults,
    };
  }
}

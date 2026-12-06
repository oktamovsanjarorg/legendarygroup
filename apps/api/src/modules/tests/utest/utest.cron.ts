import type { Clock } from '@lg/domain';
import { Inject, Injectable, Logger, type OnModuleInit } from '@nestjs/common';
import { SYSTEM_ACTOR } from '../../../common/audit/audit.service.js';
import { CLOCK_TOKEN } from '../../../common/clock/clock.tokens.js';
import { CronJobs } from '../../../common/scheduler/cron-jobs.js';
import { UtestLinkService } from './utest-link.service.js';
import { UTEST_CLIENT, type UtestClient } from './utest.client.js';
import { UtestRepository } from './utest.repository.js';

const WINDOW_DAYS = 14;
const DAY_MS = 86_400_000;

/**
 * ADR 0010, Q-128 (6): 15 daqiqada bir — oxirgi 14 kunda ulangan, e'lon qilinmagan utest
 * testlari. Qayta ishga tushirish xavfsiz: o'zgarmagan natija yozilmaydi. Bitta test xatosi
 * qolganlarini to'xtatmaydi; utest o'chiq bo'lsa (env yo'q) — hech narsa qilmaydi.
 */
@Injectable()
export class UtestSyncCron implements OnModuleInit {
  private readonly logger = new Logger(UtestSyncCron.name);

  constructor(
    @Inject(CronJobs) private readonly cron: CronJobs,
    @Inject(UTEST_CLIENT) private readonly client: UtestClient | null,
    @Inject(UtestRepository) private readonly repo: UtestRepository,
    @Inject(UtestLinkService) private readonly service: UtestLinkService,
    @Inject(CLOCK_TOKEN) private readonly clock: Clock,
  ) {}

  onModuleInit(): void {
    this.cron.register({
      id: 'tests.utest-sync',
      pattern: '*/15 * * * *',
      run: async () => {
        await this.run();
      },
    });
  }

  async run(): Promise<number> {
    const client = this.client;
    if (!client) return 0;
    const since = new Date(this.clock.now().getTime() - WINDOW_DAYS * DAY_MS);
    let changed = 0;
    for (const test of await this.repo.syncCandidates(since)) {
      try {
        const res = await this.service.syncTest(client, test, SYSTEM_ACTOR);
        changed += res.imported + res.updated;
      } catch (err) {
        this.logger.warn(`utest sinxroni (${test.id}): ${(err as Error).message}`);
      }
    }
    return changed;
  }
}

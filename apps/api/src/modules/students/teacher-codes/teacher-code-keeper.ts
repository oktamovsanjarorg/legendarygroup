import { Inject, Injectable, type OnModuleInit } from '@nestjs/common';
import { type Database } from '@lg/db';
import { SYSTEM_ACTOR } from '../../../common/audit/audit.service.js';
import { DB_TOKEN } from '../../../common/db/db.tokens.js';
import { CronJobs } from '../../../common/scheduler/cron-jobs.js';
import { GroupsQueryService } from '../../org/index.js';
import { EventHandlers } from '../../outbox/index.js';
import { TeacherCodeAssigner } from './teacher-code-assigner.service.js';

/**
 * T-554: guruhda boʻlib titul kodi yoʻq oʻquvchi qolmasin. Ustoz almashsa — darhol; har soatda —
 * qolganlari (T-554 gacha qoʻshilganlar, keyingi sanadan boshlaydigan ustoz). Bor kodga tegmaydi.
 */
@Injectable()
export class TeacherCodeKeeper implements OnModuleInit {
  constructor(
    @Inject(DB_TOKEN) private readonly db: Database,
    @Inject(EventHandlers) private readonly events: EventHandlers,
    @Inject(CronJobs) private readonly cron: CronJobs,
    @Inject(GroupsQueryService) private readonly groups: GroupsQueryService,
    @Inject(TeacherCodeAssigner) private readonly assigner: TeacherCodeAssigner,
  ) {}

  onModuleInit(): void {
    this.events.on(
      'GroupMainTeacherAssigned',
      'students.teacher-codes',
      async ({ payload }, tx) => {
        await this.assigner.ensureGroup(SYSTEM_ACTOR, tx, payload);
      },
    );
    this.cron.register({
      id: 'students.teacher-codes',
      pattern: '25 * * * *',
      run: async () => {
        await this.ensureAll();
      },
    });
  }

  /** Hamma ochiq guruh; har guruh — alohida tranzaksiya. Qaytaradi — nechta kod berildi. */
  async ensureAll(): Promise<number> {
    let given = 0;
    for (const [groupId, teacherId] of await this.groups.mainTeachers())
      given += await this.db.transaction((tx) =>
        this.assigner.ensureGroup(SYSTEM_ACTOR, tx, { groupId, teacherId }),
      );
    return given;
  }
}

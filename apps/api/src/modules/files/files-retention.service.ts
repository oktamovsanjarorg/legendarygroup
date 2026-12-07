import { Inject, Injectable, Logger, type OnModuleInit } from '@nestjs/common';
import { type Database, files } from '@lg/db';
import type { Clock } from '@lg/domain';
import { and, asc, eq, lt } from 'drizzle-orm';
import { AuditService, SYSTEM_ACTOR } from '../../common/audit/audit.service.js';
import { CLOCK_TOKEN } from '../../common/clock/clock.tokens.js';
import { DB_TOKEN } from '../../common/db/db.tokens.js';
import { CronJobs } from '../../common/scheduler/cron-jobs.js';
import { StorageService } from '../../common/storage/storage.service.js';

/**
 * Hisobot fayllari (`report_export`) vaqtinchalik: yuklab olish havolasi 10 daqiqa, bot chatida
 * nusxa Telegram'da qoladi, kerak bo'lsa qayta yaratiladi (ADR 0011). Shuncha kundan keyin
 * omborda saqlanmaydi — aks holda har «Yuklab olish» abadiy joy egallaydi.
 */
export const EXPORT_RETENTION_DAYS = 30;
const BATCH = 500;
const DAY_MS = 24 * 60 * 60 * 1000;

@Injectable()
export class FilesRetentionService implements OnModuleInit {
  private readonly logger = new Logger(FilesRetentionService.name);

  constructor(
    @Inject(DB_TOKEN) private readonly db: Database,
    @Inject(CLOCK_TOKEN) private readonly clock: Clock,
    @Inject(StorageService) private readonly storage: StorageService,
    @Inject(AuditService) private readonly audit: AuditService,
    @Inject(CronJobs) private readonly cron: CronJobs,
  ) {}

  onModuleInit(): void {
    this.cron.register({
      id: 'files.purge-exports',
      pattern: '30 3 * * *',
      run: async () => {
        const n = await this.purgeExports();
        if (n > 0) this.logger.log(`Eski hisobot fayllari o'chirildi: ${n}`);
      },
    });
  }

  /**
   * Muddati o'tgan eksport fayllari: avval ombordan, keyin qatori (ombor xato bersa — qator
   * qoladi, keyingi kecha qayta urinadi). Qayta ishga tushirish xavfsiz.
   */
  async purgeExports(): Promise<number> {
    const before = new Date(this.clock.now().getTime() - EXPORT_RETENTION_DAYS * DAY_MS);
    const old = await this.db
      .select({ id: files.id, key: files.s3Key })
      .from(files)
      .where(and(eq(files.purpose, 'report_export'), lt(files.createdAt, before)))
      .orderBy(asc(files.createdAt))
      .limit(BATCH);
    let removed = 0;
    for (const f of old) {
      try {
        await this.storage.remove(f.key);
        await this.db.delete(files).where(eq(files.id, f.id));
        removed += 1;
      } catch (err) {
        this.logger.warn(`Fayl o'chirilmadi (${f.id}): ${String(err)}`);
      }
    }
    if (removed > 0)
      await this.audit.record(SYSTEM_ACTOR, {
        action: 'file.purge',
        entity: 'file',
        after: { purpose: 'report_export', count: removed, olderThanDays: EXPORT_RETENTION_DAYS },
      });
    return removed;
  }
}

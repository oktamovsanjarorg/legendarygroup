import { Inject, Injectable } from '@nestjs/common';
import type { GradeScale, GradingConfig, GroupDetail } from '@lg/contracts';
import { type Database, grades, lessons, type Transaction } from '@lg/db';
import { rescaleGrade } from '@lg/domain';
import { eq, inArray } from 'drizzle-orm';
import { type AuditContext, AuditService } from '../../common/audit/audit.service.js';
import { DB_TOKEN } from '../../common/db/db.tokens.js';
import { GroupsService } from '../org/index.js';

/**
 * BR-33 guruh baho sozlamasi (shkala, turlar). Shkala o'zgarsa guruhning saqlangan baholari
 * shu tranzaksiyada yangi shkalaga o'tkaziladi (BR-33a) — aks holda eski «4» 0–100 shkalada
 * 4 ball bo'lib qolardi va reyting/hisobotlar buzilardi. Qayta chaqirish xavfsiz: shkala
 * o'zgarmasa baholarga tegilmaydi.
 */
@Injectable()
export class GradingConfigService {
  constructor(
    @Inject(DB_TOKEN) private readonly db: Database,
    @Inject(GroupsService) private readonly groups: GroupsService,
    @Inject(AuditService) private readonly audit: AuditService,
  ) {}

  async set(ctx: AuditContext, groupId: string, config: GradingConfig): Promise<GroupDetail> {
    return this.db.transaction(async (tx) => {
      const { before, detail } = await this.groups.setGradingConfig(ctx, tx, groupId, config);
      if (before.scale !== config.scale) {
        const count = await this.rescale(tx, groupId, before.scale, config.scale);
        await this.audit.record(
          ctx,
          {
            action: 'grade.rescale',
            entity: 'group',
            entityId: groupId,
            before: { scale: before.scale },
            after: { scale: config.scale, grades: count },
          },
          tx,
        );
      }
      return detail;
    });
  }

  private async rescale(
    tx: Transaction,
    groupId: string,
    from: GradeScale,
    to: GradeScale,
  ): Promise<number> {
    const rows = await tx
      .select({ id: grades.id, value: grades.value })
      .from(grades)
      .innerJoin(lessons, eq(lessons.id, grades.lessonId))
      .where(eq(lessons.groupId, groupId));
    const byValue = new Map<number, string[]>();
    for (const r of rows) {
      const next = rescaleGrade(r.value, from, to);
      if (next !== r.value) byValue.set(next, [...(byValue.get(next) ?? []), r.id]);
    }
    for (const [value, ids] of byValue)
      await tx.update(grades).set({ value }).where(inArray(grades.id, ids));
    return rows.length;
  }
}

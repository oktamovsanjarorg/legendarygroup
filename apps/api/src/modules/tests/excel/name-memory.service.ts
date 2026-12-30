import type { ImportFileIdentity } from '@lg/contracts';
import { excelNameMatches, type Database, type Transaction } from '@lg/db';
import type { Clock } from '@lg/domain';
import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import { inArray, sql } from 'drizzle-orm';
import { type AuditContext, AuditService } from '../../../common/audit/audit.service.js';
import { CLOCK_TOKEN } from '../../../common/clock/clock.tokens.js';
import { DB_TOKEN } from '../../../common/db/db.tokens.js';
import { AppException } from '../../../common/errors/app.exception.js';
import type { RequestUser } from '../../auth/index.js';
import { GroupsQueryService } from '../../org/index.js';
import { memoryKey, memoryParts, type Remembered } from '../name-memory.logic.js';
import { ImportDirectoryService } from './import-directory.service.js';

export interface NameAnswer {
  file: ImportFileIdentity;
  studentId: string;
}

/** Test guruhlarining asosiy ustozlari — xotira egalari. */
export interface MemoryScope {
  actor: RequestUser;
  groupIds: readonly string[];
}

/** Oʻquvchilar roʻyxatini olishda test kerak emas — hech bir guruh «test guruhi» emas. */
const NO_TEST = '00000000-0000-0000-0000-000000000000';

/** T-588 (BR-35): «Ha, shu bola» javoblari — ustoz doirasida eslab qolinadi, xato boʻlsa oʻchiriladi. */
@Injectable()
export class NameMemoryService {
  constructor(
    @Inject(DB_TOKEN) private readonly db: Database,
    @Inject(GroupsQueryService) private readonly groups: GroupsQueryService,
    @Inject(ImportDirectoryService) private readonly students: ImportDirectoryService,
    @Inject(AuditService) private readonly audit: AuditService,
    @Inject(CLOCK_TOKEN) private readonly clock: Clock,
  ) {}

  async recall({ actor, groupIds }: MemoryScope): Promise<Remembered> {
    const owners = [...new Set([...(await this.mains(groupIds)), actor.id])];
    const rows = await this.db
      .select()
      .from(excelNameMatches)
      .where(inArray(excelNameMatches.ownerId, owners));
    const out = new Map<string, Map<string, string[]>>();
    for (const r of rows) {
      const key = memoryKey(r.nameKey, r.fileCode);
      const byStudent = out.get(key) ?? new Map<string, string[]>();
      byStudent.set(r.studentId, [...(byStudent.get(r.studentId) ?? []), r.id]);
      out.set(key, byStudent);
    }
    return out;
  }

  /** Saqlash bilan bir tranzaksiyada. Shu juftlikka keyingi javob avvalgisini almashtiradi. */
  async remember(
    tx: Transaction,
    { actor, groupIds }: MemoryScope,
    answers: readonly NameAnswer[],
    ctx: AuditContext,
  ): Promise<void> {
    const mains = await this.mains(groupIds, tx);
    const owners = mains.length > 0 ? mains : [actor.id];
    const unique = new Map(
      answers
        .map((a) => ({ ...memoryParts(a.file), studentId: a.studentId }))
        .filter((a) => a.nameKey !== '')
        .map((a) => [memoryKey(a.nameKey, a.fileCode), a]),
    );
    const values = owners.flatMap((ownerId) =>
      [...unique.values()].map((a) => ({ ...a, ownerId, createdBy: actor.id })),
    );
    if (values.length === 0) return;
    const saved = await tx
      .insert(excelNameMatches)
      .values(values)
      .onConflictDoUpdate({
        target: [excelNameMatches.ownerId, excelNameMatches.nameKey, excelNameMatches.fileCode],
        set: { studentId: sql`excluded.student_id`, updatedAt: this.clock.now() },
      })
      .returning({ id: excelNameMatches.id });
    await this.audit.record(
      ctx,
      {
        action: 'test.name_match_remember',
        entity: 'excel_name_match',
        entityId: saved[0]?.id ?? actor.id,
        after: { count: unique.size, studentIds: [...unique.values()].map((a) => a.studentId) },
      },
      tx,
    );
  }

  /** Faqat xodim koʻra oladigan oʻquvchining javobi oʻchadi; begonasi — 404. */
  async forget(actor: RequestUser, ids: readonly string[], ctx: AuditContext): Promise<void> {
    const rows = await this.db
      .select()
      .from(excelNameMatches)
      .where(inArray(excelNameMatches.id, [...ids]));
    if (rows.length === 0) return;
    const day = { id: NO_TEST, date: this.clock.today() };
    const mine = new Set((await this.students.load(actor, day)).map((s) => s.id));
    if (rows.some((r) => !mine.has(r.studentId)))
      throw new AppException(HttpStatus.NOT_FOUND, 'STUDENT_NOT_FOUND');
    await this.db.transaction(async (tx) => {
      await tx.delete(excelNameMatches).where(
        inArray(
          excelNameMatches.id,
          rows.map((r) => r.id),
        ),
      );
      for (const r of rows)
        await this.audit.record(
          ctx,
          {
            action: 'test.name_match_forget',
            entity: 'excel_name_match',
            entityId: r.id,
            before: { studentId: r.studentId, ownerId: r.ownerId, fileCode: r.fileCode },
          },
          tx,
        );
    });
  }

  private async mains(groupIds: readonly string[], tx?: Transaction): Promise<string[]> {
    const map = await this.groups.mainTeachers(tx, groupIds);
    return [...new Set(map.values())];
  }
}

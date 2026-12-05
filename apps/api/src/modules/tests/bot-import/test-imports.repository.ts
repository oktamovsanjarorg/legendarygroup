import { type Database, imports, type ImportRow, tests, type TestRow, users } from '@lg/db';
import { Inject, Injectable } from '@nestjs/common';
import { and, desc, eq, inArray } from 'drizzle-orm';
import { DB_TOKEN } from '../../../common/db/db.tokens.js';

/** B-04 (T-302): bot orqali kelgan Excel — kutilayotgan import yozuvi. */
@Injectable()
export class TestImportsRepository {
  constructor(@Inject(DB_TOKEN) private readonly db: Database) {}

  async userIdByTelegram(telegramId: number): Promise<string | null> {
    const [row] = await this.db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.telegramId, BigInt(telegramId)));
    return row?.id ?? null;
  }

  /** E'lon qilinmagan testlar — yangisi birinchi; bot tugmalari uchun 8 tagacha. */
  async draftTestsInGroups(groupIds: readonly string[]): Promise<TestRow[]> {
    if (groupIds.length === 0) return [];
    return this.db
      .select()
      .from(tests)
      .where(and(inArray(tests.groupId, [...groupIds]), eq(tests.status, 'draft')))
      .orderBy(desc(tests.date), desc(tests.createdAt))
      .limit(8);
  }

  async createPending(data: {
    branchId: string;
    fileId: string;
    testId: string;
    createdBy: string;
  }): Promise<ImportRow> {
    const [row] = await this.db
      .insert(imports)
      .values({
        branchId: data.branchId,
        kind: 'test_results',
        fileId: data.fileId,
        mapping: { testId: data.testId, source: 'bot' },
        status: 'pending',
        createdBy: data.createdBy,
      })
      .returning();
    if (!row) throw new Error('IMPORT_CREATE_FAILED');
    return row;
  }

  async findImport(id: string): Promise<ImportRow | undefined> {
    const [row] = await this.db.select().from(imports).where(eq(imports.id, id));
    return row;
  }
}

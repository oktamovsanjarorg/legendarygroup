import { Inject, Injectable } from '@nestjs/common';
import type { StudentBalanceItem } from '@lg/contracts';
import { type Database, ledgerEntries, students } from '@lg/db';
import { and, eq, inArray, sql } from 'drizzle-orm';
import { DB_TOKEN } from '../../common/db/db.tokens.js';
import type { RequestUser } from '../auth/index.js';
import { StudentScopeService } from '../students/index.js';

/**
 * T-527: ro'yxatdagi o'quvchilar balansi bitta so'rovda. Hisob `ledger/:id/summary` bilan bir xil
 * (`−Σ ledger`); ko'rinmaydigan o'quvchi (scope) — jimgina tushib qoladi.
 */
@Injectable()
export class StudentBalancesService {
  constructor(
    @Inject(DB_TOKEN) private readonly db: Database,
    @Inject(StudentScopeService) private readonly scope: StudentScopeService,
  ) {}

  async list(user: RequestUser, ids: readonly string[]): Promise<StudentBalanceItem[]> {
    const scope = this.scope.scopeFor(user);
    const wanted = inArray(students.id, [...ids]);
    const rows = await this.db
      .select({
        studentId: students.id,
        balance: sql<string>`(-coalesce(sum(${ledgerEntries.amount}), 0))::text`,
      })
      .from(students)
      .leftJoin(ledgerEntries, eq(ledgerEntries.studentId, students.id))
      .where(scope.kind === 'all' ? wanted : and(wanted, scope.where))
      .groupBy(students.id);
    return rows;
  }
}

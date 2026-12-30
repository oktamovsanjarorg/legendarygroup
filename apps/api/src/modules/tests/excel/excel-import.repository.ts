import type { ExcelImportStatus } from '@lg/contracts';
import {
  type Database,
  type ImportRow,
  imports,
  type TestRow,
  tests,
  type Transaction,
} from '@lg/db';
import { Inject, Injectable } from '@nestjs/common';
import { and, desc, eq, sql } from 'drizzle-orm';
import { DB_TOKEN } from '../../../common/db/db.tokens.js';
import type { PackedGrid } from './packed-grid.js';

export const EXCEL_KIND = 'test_excel';

/** Xodim tanlaganlari; yozilmagani fayldan aniqlanadi. */
export interface ExcelChoice {
  groupIds?: string[];
  title?: string;
  date?: string;
  maxScore?: number;
  key?: string[];
}

/** `imports.mapping`: fayl jadvali va tanlovlar — har qadamda qayta hisoblanadi, fayl qayta soʻralmaydi. */
export interface ExcelMapping {
  hash: string;
  fileName: string;
  grids: PackedGrid[];
  choice: ExcelChoice;
  /** Ilovada ochiq turgan (oddiy) test: natija yangi testga emas, shunga yoziladi. */
  intoTestId?: string;
  testId?: string;
  /** Yozib boʻlingan qatorlar (`rowNumber`). */
  savedRows?: number[];
}

export interface ExcelRow {
  id: string;
  branchId: string;
  status: ExcelImportStatus;
  createdBy: string;
  mapping: ExcelMapping;
}

type Exec = Database | Transaction;

const view = (r: ImportRow): ExcelRow => ({
  id: r.id,
  branchId: r.branchId,
  status: r.status as ExcelImportStatus,
  createdBy: r.createdBy,
  mapping: r.mapping as ExcelMapping,
});

const hashOf = sql`${imports.mapping} ->> 'hash'`;

/** T-586: koʻrib chiqilayotgan va saqlangan Excel fayllari (`imports`). */
@Injectable()
export class ExcelImportRepository {
  constructor(@Inject(DB_TOKEN) private readonly db: Database) {}

  async insert(row: Omit<ExcelRow, 'id' | 'status'>): Promise<ExcelRow> {
    const [saved] = await this.db
      .insert(imports)
      .values({ ...row, kind: EXCEL_KIND, status: 'pending' })
      .returning();
    if (!saved) throw new Error('IMPORT_LOG_FAILED');
    return view(saved);
  }

  async find(id: string, exec: Exec = this.db): Promise<ExcelRow | undefined> {
    const [row] = await exec
      .select()
      .from(imports)
      .where(and(eq(imports.id, id), eq(imports.kind, EXCEL_KIND)));
    return row && view(row);
  }

  /** Bitta fayl bir vaqtda ikki marta saqlanmasin (ikki marta bosilgan tugma, ikki xodim). */
  async lock(tx: Transaction, id: string, hash: string): Promise<ExcelRow | undefined> {
    await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext('test-excel'), hashtext(${hash}))`);
    return this.find(id, tx);
  }

  async update(
    id: string,
    patch: { status?: ExcelImportStatus; mapping?: ExcelMapping; report?: object },
    exec: Exec = this.db,
  ): Promise<void> {
    await exec.update(imports).set(patch).where(eq(imports.id, id));
  }

  /** Oʻqib boʻlmagan fayl qoralamasi iz qoldirmaydi. */
  async discard(id: string): Promise<void> {
    await this.db.delete(imports).where(and(eq(imports.id, id), eq(imports.status, 'pending')));
  }

  /** Shu xodimning hali saqlanmagan xuddi shu fayli. */
  async pendingSame(hash: string, createdBy: string): Promise<ExcelRow | undefined> {
    const [row] = await this.db
      .select()
      .from(imports)
      .where(
        and(
          eq(imports.kind, EXCEL_KIND),
          eq(imports.status, 'pending'),
          eq(imports.createdBy, createdBy),
          sql`${hashOf} = ${hash}`,
          sql`${imports.mapping} ->> 'intoTestId' is null`,
        ),
      )
      .orderBy(desc(imports.createdAt))
      .limit(1);
    return row && view(row);
  }

  /** Shu fayldan saqlangan testlar, yangisi birinchi. */
  async savedTests(hash: string, exec: Exec = this.db): Promise<TestRow[]> {
    const rows = await exec
      .select({ test: tests })
      .from(imports)
      .innerJoin(tests, sql`${tests.id}::text = ${imports.mapping} ->> 'testId'`)
      .where(
        and(eq(imports.kind, EXCEL_KIND), eq(imports.status, 'saved'), sql`${hashOf} = ${hash}`),
      )
      .orderBy(desc(imports.createdAt));
    return rows.map((r) => r.test);
  }

  /** Shu nom va sanadagi, hali yuborilmagan Excel testlari (tuzatilgan faylni qayta yuborganda). */
  async sameNamed(title: string, date: string, exec: Exec = this.db): Promise<TestRow[]> {
    return exec
      .select()
      .from(tests)
      .where(
        and(
          eq(tests.title, title),
          eq(tests.date, date),
          eq(tests.status, 'draft'),
          sql`${tests.settings} ->> 'paper' is not null`,
        ),
      )
      .orderBy(desc(tests.createdAt));
  }
}

import { Inject, Injectable } from '@nestjs/common';
import { type Database, files, paymentSubmissions } from '@lg/db';
import { and, eq, inArray, lt, sql } from 'drizzle-orm';
import { DB_TOKEN } from '../../common/db/db.tokens.js';

/** Chek navbati tekshiruvlari: kechikkan (BR-13) va takror rasm (BR-15). */
@Injectable()
export class SubmissionChecksRepository {
  constructor(@Inject(DB_TOKEN) private readonly db: Database) {}

  /** BR-13: `before` dan beri ko'rib chiqilmagan cheklar. */
  async pendingBefore(before: Date): Promise<string[]> {
    const s = paymentSubmissions;
    const rows = await this.db
      .select({ id: s.id })
      .from(s)
      .where(and(eq(s.status, 'pending_review'), lt(s.createdAt, before)));
    return rows.map((r) => r.id);
  }

  /** BR-15: har yuklash — yangi fayl ID, shuning uchun rasm hash'i; tasdiqlangan chek ham. */
  async receiptUsed(fileId: string): Promise<boolean> {
    const [row] = await this.db
      .select({ id: paymentSubmissions.id })
      .from(paymentSubmissions)
      .innerJoin(files, eq(files.id, paymentSubmissions.fileId))
      .where(
        and(
          sql`${files.sha256} = (SELECT f.sha256 FROM files f WHERE f.id = ${fileId})`,
          inArray(paymentSubmissions.status, ['pending_review', 'confirmed']),
        ),
      )
      .limit(1);
    return row !== undefined;
  }
}

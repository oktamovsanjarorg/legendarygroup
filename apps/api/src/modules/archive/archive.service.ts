import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import type { ArchiveKind, ArchiveResponse, ArchiveSummary } from '@lg/contracts';
import { archivedRecords, type Database, type Transaction, users } from '@lg/db';
import type { Clock } from '@lg/domain';
import { and, desc, eq, isNull } from 'drizzle-orm';
import { type AuditContext, AuditService } from '../../common/audit/audit.service.js';
import { CLOCK_TOKEN } from '../../common/clock/clock.tokens.js';
import { DB_TOKEN } from '../../common/db/db.tokens.js';
import { AppException } from '../../common/errors/app.exception.js';
import type { RequestUser } from '../auth/index.js';

export interface RestoreContext {
  tx: Transaction;
  ctx: AuditContext;
  user: RequestUser;
  archivedAt: Date;
}

/** Arxivlagan modul qaytarishni ham oʻzi biladi — oʻz jadvaliga faqat oʻzi yozadi. */
export type Restorer = (payload: unknown, at: RestoreContext) => Promise<void>;

/** Takroriy yozuv, ustma-ust davr yoki bogʻlangan yozuv yoʻq — qaytarib boʻlmaydi. */
const CONFLICT_CODES = new Set(['23505', '23P01', '23503']);

function pgCode(error: unknown): string | undefined {
  const e = error as { code?: string; cause?: unknown } | undefined;
  return e?.code ?? (e?.cause ? pgCode(e.cause) : undefined);
}

export function archiveConflict(): AppException {
  return new AppException(HttpStatus.CONFLICT, 'ARCHIVE_CONFLICT');
}

/** jsonb `bigint` saqlamaydi — satr qilib yoziladi, qaytarishda `BigInt()`. */
function toJson(value: unknown): unknown {
  return JSON.parse(
    JSON.stringify(value, (_key, v: unknown) => (typeof v === 'bigint' ? v.toString() : v)),
  );
}

/** Roʻyxatda shu foydalanuvchi koʻra oladigan yozuvlar (masalan ustozning oʻz guruhlari). */
export type Visibility = (payload: unknown, user: RequestUser) => Promise<boolean>;

@Injectable()
export class ArchiveService {
  private readonly restorers = new Map<ArchiveKind, Restorer>();
  private readonly visibility = new Map<ArchiveKind, Visibility>();

  constructor(
    @Inject(DB_TOKEN) private readonly db: Database,
    @Inject(CLOCK_TOKEN) private readonly clock: Clock,
    @Inject(AuditService) private readonly audit: AuditService,
  ) {}

  register(kind: ArchiveKind, restore: Restorer, visible?: Visibility): void {
    this.restorers.set(kind, restore);
    if (visible) this.visibility.set(kind, visible);
  }

  /** Asl yozuvni oʻchirayotgan tranzaksiya ichida chaqiriladi. */
  async put(
    tx: Transaction,
    actorId: string | null,
    r: { kind: ArchiveKind; entityId: string; summary: ArchiveSummary; payload: unknown },
  ): Promise<void> {
    await tx
      .insert(archivedRecords)
      .values({ ...r, payload: toJson(r.payload), archivedBy: actorId });
  }

  async list(kind: ArchiveKind, user: RequestUser): Promise<ArchiveResponse> {
    const rows = await this.db
      .select({ r: archivedRecords, by: users.fullName })
      .from(archivedRecords)
      .leftJoin(users, eq(users.id, archivedRecords.archivedBy))
      .where(and(eq(archivedRecords.kind, kind), isNull(archivedRecords.restoredAt)))
      .orderBy(desc(archivedRecords.createdAt))
      .limit(200);
    const visible = this.visibility.get(kind);
    const shown = visible ? await Promise.all(rows.map(({ r }) => visible(r.payload, user))) : [];
    return {
      items: rows
        .filter((_, i) => !visible || shown[i])
        .map(({ r, by }) => ({
          ...r.summary,
          id: r.id,
          archivedAt: r.createdAt.toISOString(),
          archivedBy: by,
        })),
    };
  }

  async restore(kind: ArchiveKind, id: string, ctx: AuditContext, user: RequestUser) {
    const restore = this.restorers.get(kind);
    if (!restore) throw new Error(`Tiklovchi yoʻq: ${kind}`);
    try {
      await this.db.transaction(async (tx) => {
        const [row] = await tx
          .select()
          .from(archivedRecords)
          .where(and(eq(archivedRecords.id, id), eq(archivedRecords.kind, kind)))
          .for('update');
        if (!row || row.restoredAt) throw new AppException(HttpStatus.NOT_FOUND, 'NOT_FOUND');
        await restore(row.payload, { tx, ctx, user, archivedAt: row.createdAt });
        await tx
          .update(archivedRecords)
          .set({ restoredAt: this.clock.now(), restoredBy: ctx.actorId })
          .where(eq(archivedRecords.id, id));
        await this.audit.record(
          ctx,
          {
            action: 'archive.restore',
            entity: kind,
            entityId: row.entityId,
            after: { ...row.summary },
          },
          tx,
        );
      });
    } catch (error) {
      if (CONFLICT_CODES.has(pgCode(error) ?? '')) throw archiveConflict();
      throw error;
    }
  }
}

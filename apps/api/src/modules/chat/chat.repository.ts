import { Inject, Injectable } from '@nestjs/common';
import {
  type ChatMessageRow,
  chatMessages,
  chatThreads,
  type Database,
  type NewChatMessageRow,
  type Transaction,
  users,
} from '@lg/db';
import { and, count, desc, eq, gte, inArray, isNotNull, sql, type SQL } from 'drizzle-orm';
import { DB_TOKEN } from '../../common/db/db.tokens.js';

/** Suhbat holatini xabar bilan birga qanday oʻzgartirish (BR-47). */
export type WaitingChange = 'start' | 'clear' | 'keep';

export interface ThreadHead {
  userId: string;
  lastMessageAt: Date;
  waitingSince: Date | null;
}

export type MessageWithAuthor = ChatMessageRow & { authorName: string };

const LIST_LIMIT = 300;

/** ADR 0012: `chat_messages` faqat INSERT; holat — `chat_threads`da. */
@Injectable()
export class ChatRepository {
  constructor(@Inject(DB_TOKEN) private readonly db: Database) {}

  transaction<T>(fn: (tx: Transaction) => Promise<T>): Promise<T> {
    return this.db.transaction(fn);
  }

  /**
   * Xabar + suhbat qatori bitta tranzaksiyada; «kutilmoqda» boshlanishi saqlanadi. `id` berilgan va
   * bunday xabar bor boʻlsa — hech narsa oʻzgarmaydi, bori qaytadi (`isNew: false`).
   */
  async append(
    tx: Transaction,
    row: NewChatMessageRow & { createdAt: Date },
    waiting: WaitingChange,
  ): Promise<{ msg: ChatMessageRow; isNew: boolean }> {
    const at = row.createdAt;
    if (row.id) {
      await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtextextended(${row.id}, 0))`);
      const [same] = await tx.select().from(chatMessages).where(eq(chatMessages.id, row.id));
      if (same) return { msg: same, isNew: false };
    }
    const nextWaiting =
      waiting === 'start'
        ? sql`COALESCE(${chatThreads.waitingSince}, ${at.toISOString()}::timestamptz)`
        : waiting === 'clear'
          ? sql`NULL`
          : sql`${chatThreads.waitingSince}`;
    await tx
      .insert(chatThreads)
      .values({
        userId: row.threadUserId,
        lastMessageAt: at,
        waitingSince: waiting === 'start' ? at : null,
      })
      .onConflictDoUpdate({
        target: chatThreads.userId,
        set: {
          lastMessageAt: sql`GREATEST(${chatThreads.lastMessageAt}, excluded.last_message_at)`,
          waitingSince: nextWaiting,
        },
      });
    const [msg] = await tx.insert(chatMessages).values(row).returning();
    if (!msg) throw new Error('chat xabari yozilmadi');
    return { msg, isNew: true };
  }

  /** «Javob shart emas» — `true`: holat oʻzgardi. */
  async clearWaiting(userId: string): Promise<boolean> {
    const rows = await this.db
      .update(chatThreads)
      .set({ waitingSince: null })
      .where(and(eq(chatThreads.userId, userId), isNotNull(chatThreads.waitingSince)))
      .returning({ userId: chatThreads.userId });
    return rows.length > 0;
  }

  async head(userId: string): Promise<ThreadHead | null> {
    const [row] = await this.db
      .select({
        userId: chatThreads.userId,
        lastMessageAt: chatThreads.lastMessageAt,
        waitingSince: chatThreads.waitingSince,
      })
      .from(chatThreads)
      .where(eq(chatThreads.userId, userId));
    return row ?? null;
  }

  /** Egasining `since`dan beri yozgan xabarlari soni (spam chegarasi). */
  async inboundSince(userId: string, since: Date): Promise<number> {
    const [row] = await this.db
      .select({ n: count() })
      .from(chatMessages)
      .where(
        and(
          eq(chatMessages.threadUserId, userId),
          eq(chatMessages.direction, 'in'),
          gte(chatMessages.createdAt, since),
        ),
      );
    return row?.n ?? 0;
  }

  /** Shu kanaldan oxirgi kiruvchi xabar vaqti («yetkazildi» tasdigʻi uchun). */
  async lastInbound(userId: string, channel: NewChatMessageRow['channel']): Promise<Date | null> {
    const [row] = await this.db
      .select({ at: chatMessages.createdAt })
      .from(chatMessages)
      .where(
        and(
          eq(chatMessages.threadUserId, userId),
          eq(chatMessages.direction, 'in'),
          eq(chatMessages.channel, channel),
        ),
      )
      .orderBy(desc(chatMessages.createdAt))
      .limit(1);
    return row?.at ?? null;
  }

  /** Oxirgi `limit` ta xabar (eskisi birinchi). */
  async messages(userId: string, limit: number): Promise<MessageWithAuthor[]> {
    const rows = await this.db
      .select({ m: chatMessages, authorName: users.fullName })
      .from(chatMessages)
      .innerJoin(users, eq(users.id, chatMessages.authorId))
      .where(eq(chatMessages.threadUserId, userId))
      .orderBy(desc(chatMessages.createdAt), desc(chatMessages.id))
      .limit(limit);
    return rows.reverse().map((r) => ({ ...r.m, authorName: r.authorName }));
  }

  async findMessage(id: string): Promise<ChatMessageRow | null> {
    const [row] = await this.db.select().from(chatMessages).where(eq(chatMessages.id, id));
    return row ?? null;
  }

  /**
   * Roʻyxat: kutayotganlar tepada, keyin eng yangisi. `owners` — scope (null — hammasi).
   * 34-band: faqat oʻzi yozgan (murojaat qilgan) odamlar; xodim boshlagan, javobsiz suhbat
   * roʻyxatda yoʻq — uni qidiruv yoki «Yangi xabar» orqali ochish mumkin.
   */
  async threads(
    owners: readonly string[] | null,
    waitingOnly: boolean,
  ): Promise<(ThreadHead & { unread: number })[]> {
    if (owners?.length === 0) return [];
    const where: SQL[] = [
      sql`EXISTS (SELECT 1 FROM ${chatMessages} m
        WHERE m.thread_user_id = ${chatThreads.userId} AND m.direction = 'in')`,
    ];
    if (owners) where.push(inArray(chatThreads.userId, [...owners]));
    if (waitingOnly) where.push(isNotNull(chatThreads.waitingSince));
    return this.db
      .select({
        userId: chatThreads.userId,
        lastMessageAt: chatThreads.lastMessageAt,
        waitingSince: chatThreads.waitingSince,
        // Kutish boshlangandan beri kelgan xabarlar soni (Telegram'dagi raqamli belgi).
        unread: sql<number>`(
          SELECT count(*)::int FROM ${chatMessages} m
          WHERE m.thread_user_id = ${chatThreads.userId} AND m.direction = 'in'
            AND ${chatThreads.waitingSince} IS NOT NULL AND m.created_at >= ${chatThreads.waitingSince}
        )`,
      })
      .from(chatThreads)
      .where(and(...where))
      .orderBy(sql`${chatThreads.waitingSince} IS NULL`, desc(chatThreads.lastMessageAt))
      .limit(LIST_LIMIT);
  }

  async waitingCount(owners: readonly string[] | null): Promise<number> {
    if (owners?.length === 0) return 0;
    const [row] = await this.db
      .select({ n: count() })
      .from(chatThreads)
      .where(
        and(
          isNotNull(chatThreads.waitingSince),
          owners ? inArray(chatThreads.userId, [...owners]) : undefined,
        ),
      );
    return row?.n ?? 0;
  }

  /** Javob kutayotgan suhbatlar: kutish boshlangandan beri kelgan xabarlar soni (BR-47). */
  async unreadCounts(userIds: readonly string[]): Promise<Map<string, number>> {
    if (userIds.length === 0) return new Map();
    const rows = await this.db
      .select({ userId: chatThreads.userId, n: count(chatMessages.id) })
      .from(chatThreads)
      .leftJoin(
        chatMessages,
        and(
          eq(chatMessages.threadUserId, chatThreads.userId),
          eq(chatMessages.direction, 'in'),
          gte(chatMessages.createdAt, chatThreads.waitingSince),
        ),
      )
      .where(and(inArray(chatThreads.userId, [...userIds]), isNotNull(chatThreads.waitingSince)))
      .groupBy(chatThreads.userId);
    return new Map(rows.map((r) => [r.userId, Math.max(1, r.n)]));
  }

  /** Har suhbatning oxirgi xabari. */
  async lastMessages(userIds: readonly string[]): Promise<Map<string, ChatMessageRow>> {
    if (userIds.length === 0) return new Map();
    const rows = await this.db
      .selectDistinctOn([chatMessages.threadUserId])
      .from(chatMessages)
      .where(inArray(chatMessages.threadUserId, [...userIds]))
      .orderBy(chatMessages.threadUserId, desc(chatMessages.createdAt), desc(chatMessages.id));
    return new Map(rows.map((r) => [r.threadUserId, r]));
  }
}

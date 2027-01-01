import { Inject, Injectable } from '@nestjs/common';
import { type Database, type NewNotificationRow, notifications, users } from '@lg/db';
import type { NotificationChannel, NotificationStatus, NotificationType } from '@lg/contracts';
import { and, desc, eq, gt, inArray, isNotNull, isNull, notExists, or, sql } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import { DB_TOKEN } from '../../common/db/db.tokens.js';

/** Tranzaksiya ichida ham (event handler) ishlashi uchun. */
type Executor = Pick<Database, 'update'>;

export interface CreateNotificationParams {
  branchId: string;
  userId: string;
  type: NotificationType;
  channel?: 'telegram' | 'sms' | 'push';
  recipient: string;
  title: string | null;
  body: string;
  payload: Record<string, unknown>;
  status?: NotificationStatus;
  jobId?: string;
  dedupeKey?: string;
}

/** B-03: navbatda qotgan xabar `failed` qilinganda sabab. */
export const STALE_QUEUED = 'STALE_QUEUED';

/** Ro'yxat chegarasi: bloklangan chatlar yig'ilib qolsa ham ekran ochiladi. */
const UNDELIVERED_LIMIT = 500;

@Injectable()
export class NotificationsRepository {
  constructor(@Inject(DB_TOKEN) private readonly db: Database) {}

  /** Bildirishnomani bazaga yozadi */
  async createNotification(params: CreateNotificationParams) {
    const row: NewNotificationRow = {
      branchId: params.branchId,
      userId: params.userId,
      type: params.type,
      channel: params.channel ?? 'telegram',
      recipient: params.recipient,
      title: params.title,
      body: params.body,
      payload: params.payload,
      status: params.status ?? 'queued',
      jobId: params.jobId,
      dedupeKey: params.dedupeKey ?? null,
    };

    const [created] = await this.db
      .insert(notifications)
      .values(row)
      .onConflictDoNothing()
      .returning();
    return created;
  }

  /** Bir hodisaning kartasi (dedupe kaliti bo'yicha) — qayta yubormay yangilash uchun. */
  async findByDedupeKey(dedupeKey: string) {
    const [row] = await this.db
      .select()
      .from(notifications)
      .where(eq(notifications.dedupeKey, dedupeKey));
    return row;
  }

  /** Navbatga tushmay qolgan (`reason`) yozuvni qaytadan `queued` qiladi — atomik, bittasi oladi. */
  async reclaim(dedupeKey: string, reason: string) {
    const [row] = await this.db
      .update(notifications)
      .set({ status: 'queued', failedReason: null, updatedAt: sql`now()` })
      .where(
        and(
          eq(notifications.dedupeKey, dedupeKey),
          eq(notifications.status, 'failed'),
          eq(notifications.failedReason, reason),
        ),
      )
      .returning();
    return row;
  }

  /** Kalit prefiksi bo'yicha yuborilgan Telegram kartalar (bir hodisa — bir necha xodimga). */
  async findSentCardsByPrefix(prefix: string) {
    return this.db
      .select()
      .from(notifications)
      .where(
        and(
          sql`starts_with(${notifications.dedupeKey}, ${prefix})`,
          eq(notifications.channel, 'telegram'),
          isNotNull(notifications.telegramMessageId),
        ),
      );
  }

  /** Karta matni va tugmalari yangilandi (Telegram'dagi xabar alohida tahrirlanadi). */
  async updateContent(
    id: string,
    c: { title: string | null; body: string; payload: Record<string, unknown> },
  ) {
    await this.db
      .update(notifications)
      .set({ ...c, updatedAt: sql`now()` })
      .where(eq(notifications.id, id));
  }

  /**
   * Yetib bormagan (failed/blocked) bildirishnomalar ro'yxati. Shu odamga keyinroq boshqa xabar
   * yetgan boʻlsa — koʻrsatilmaydi (yozuv bazada qoladi).
   */
  async getUndelivered(branchId: string, status?: 'failed' | 'blocked') {
    const targetStatuses: Array<'failed' | 'blocked' | 'queued' | 'sent'> = status
      ? [status]
      : ['failed', 'blocked'];
    const later = alias(notifications, 'later');
    const reachedSince = this.db
      .select({ id: later.id })
      .from(later)
      .where(
        and(
          eq(later.userId, notifications.userId),
          eq(later.status, 'sent'),
          gt(later.sentAt, notifications.createdAt),
        ),
      );

    return this.db
      .select({
        id: notifications.id,
        userId: notifications.userId,
        userName: users.fullName,
        phone: users.phone,
        telegramId: users.telegramId,
        recipient: notifications.recipient,
        body: notifications.body,
        type: notifications.type,
        status: notifications.status,
        failedReason: notifications.failedReason,
        attempts: notifications.attempts,
        createdAt: notifications.createdAt,
      })
      .from(notifications)
      .innerJoin(users, eq(users.id, notifications.userId))
      .where(
        and(
          eq(notifications.branchId, branchId),
          inArray(notifications.status, targetStatuses),
          notExists(reachedSince),
        ),
      )
      .orderBy(desc(notifications.createdAt))
      .limit(UNDELIVERED_LIMIT);
  }

  /** Qayta yuborish uchun band qiladi: ikki marta bosilsa ikkinchisi `null` oladi. */
  async claimForRetry(id: string, recipient: string, channel: NotificationChannel = 'telegram') {
    const [row] = await this.db
      .update(notifications)
      .set({
        status: 'queued',
        attempts: sql`${notifications.attempts} + 1`,
        failedReason: null,
        recipient,
        channel,
        updatedAt: sql`now()`,
      })
      .where(and(eq(notifications.id, id), inArray(notifications.status, ['failed', 'blocked'])))
      .returning();
    return row ?? null;
  }

  /** Faqat navbatdagi xabar: fayl qismi yiqilgan bo'lsa, `failed` ustidan yozilmaydi. */
  async markSent(id: string, at: Date, telegramMessageId?: bigint) {
    // ADR 0012: birinchi xabar ID'si qoladi (karta; keyingi nusxa/fayl uni almashtirmaydi).
    if (telegramMessageId !== undefined)
      await this.db
        .update(notifications)
        .set({ telegramMessageId })
        .where(and(eq(notifications.id, id), isNull(notifications.telegramMessageId)));
    await this.db
      .update(notifications)
      .set({ status: 'sent', sentAt: at, updatedAt: at })
      .where(
        and(
          eq(notifications.id, id),
          or(
            eq(notifications.status, 'queued'),
            // B-03: tozalovchi belgilagan, lekin xabar baribir yetib bordi — `sent` ga qaytadi.
            and(eq(notifications.status, 'failed'), eq(notifications.failedReason, STALE_QUEUED)),
          ),
        ),
      )
      .returning({ id: notifications.id });
  }

  /**
   * B-03: `cutoff` dan eski, hali yuborilmagan (`queued`) xabarlarni `failed` qiladi — eskirgan
   * e'lon kech yuborilmasin; xodim W-22 «Yetib bormaganlar»da koʻrib, qoʻlda qayta yuboradi.
   * Qayta ishga tushirish xavfsiz (faqat `queued` qatorlar).
   */
  async failStaleQueued(cutoff: Date): Promise<number> {
    const rows = await this.db
      .update(notifications)
      .set({ status: 'failed', failedReason: STALE_QUEUED, updatedAt: sql`now()` })
      // Ataylab kutayotgan (tungi) xabar oʻz vaqtidan (`sendAt`) boshlab sanaladi.
      .where(
        and(
          eq(notifications.status, 'queued'),
          sql`coalesce((${notifications.payload}->>'sendAt')::timestamptz, ${notifications.createdAt}) < ${cutoff.toISOString()}`,
        ),
      )
      .returning({ id: notifications.id });
    return rows.length;
  }

  async setSendAt(id: string, sendAt: string) {
    await this.db
      .update(notifications)
      .set({ payload: sql`${notifications.payload} || ${JSON.stringify({ sendAt })}::jsonb` })
      .where(eq(notifications.id, id));
  }

  /** Kalit prefiksi boʻyicha hamma yozuv (holatidan qatʼi nazar). */
  async findByPrefix(prefix: string) {
    return this.db
      .select()
      .from(notifications)
      .where(sql`starts_with(${notifications.dedupeKey}, ${prefix})`);
  }

  /** Shu odamga hali ketmagan «toʻlov bekor qilindi» xabarlari (shu oʻquvchi boʻyicha). */
  async findPendingCancellations(userId: string, studentId: string) {
    return this.db
      .select()
      .from(notifications)
      .where(
        and(
          eq(notifications.userId, userId),
          eq(notifications.type, 'billing_payment_confirmed'),
          eq(notifications.status, 'queued'),
          sql`${notifications.payload}->>'kind' = 'cancelled'`,
          sql`${notifications.payload}->>'studentId' = ${studentId}`,
        ),
      );
  }

  async remove(id: string) {
    await this.db.delete(notifications).where(eq(notifications.id, id));
  }

  /** ID bo'yicha bildirishnomani topadi */
  async findStatuses(ids: string[]) {
    if (ids.length === 0) return [];
    return this.db
      .select({
        id: notifications.id,
        status: notifications.status,
        failedReason: notifications.failedReason,
        sentAt: notifications.sentAt,
      })
      .from(notifications)
      .where(inArray(notifications.id, ids));
  }

  async findById(id: string) {
    const [row] = await this.db.select().from(notifications).where(eq(notifications.id, id));
    return row;
  }

  /** Bildirishnoma holatini yangilaydi */
  async updateStatus(
    id: string,
    status: NotificationStatus,
    opts: {
      attempts?: number;
      failedReason?: string | null;
      sentAt?: Date | null;
      recipient?: string;
    } = {},
    db: Executor = this.db,
  ) {
    await db
      .update(notifications)
      .set({
        status,
        attempts: opts.attempts !== undefined ? opts.attempts : undefined,
        failedReason: opts.failedReason,
        sentAt: opts.sentAt,
        recipient: opts.recipient,
        updatedAt: sql`now()`,
      })
      .where(eq(notifications.id, id));
  }

  /** Chat bloklanganda oxirgi xabarlarni 'blocked' ga o'tkazadi */
  async markChatBlocked(chatId: string, reason: string, db: Executor = this.db) {
    await db
      .update(notifications)
      .set({
        status: 'blocked',
        failedReason: reason,
        updatedAt: sql`now()`,
      })
      .where(
        and(
          eq(notifications.recipient, chatId),
          inArray(notifications.status, ['queued', 'failed']),
        ),
      );
  }
}

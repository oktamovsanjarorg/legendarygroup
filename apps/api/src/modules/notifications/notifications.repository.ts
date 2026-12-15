import { Inject, Injectable } from '@nestjs/common';
import {
  type Database,
  type NewNotificationRow,
  notificationPreferences,
  notifications,
  users,
} from '@lg/db';
import type { NotificationChannel, NotificationStatus, NotificationType } from '@lg/contracts';
import { and, desc, eq, inArray, isNull, sql } from 'drizzle-orm';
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

  /** Foydalanuvchi sozlamalarini oladi */
  async getUserPreferences(userId: string) {
    return this.db
      .select()
      .from(notificationPreferences)
      .where(eq(notificationPreferences.userId, userId));
  }

  /** Foydalanuvchi sozlamasini yangilaydi (upsert) */
  async upsertUserPreference(userId: string, type: NotificationType, enabled: boolean) {
    await this.db
      .insert(notificationPreferences)
      .values({ userId, type, enabled })
      .onConflictDoUpdate({
        target: [notificationPreferences.userId, notificationPreferences.type],
        set: { enabled, updatedAt: sql`now()` },
      });
  }

  /** Yetib bormagan (failed/blocked) bildirishnomalar ro'yxati */
  async getUndelivered(branchId: string, status?: 'failed' | 'blocked') {
    const targetStatuses: Array<'failed' | 'blocked' | 'queued' | 'sent'> = status
      ? [status]
      : ['failed', 'blocked'];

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
        and(eq(notifications.branchId, branchId), inArray(notifications.status, targetStatuses)),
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
      .where(and(eq(notifications.id, id), eq(notifications.status, 'queued')));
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

import { Inject, Injectable } from '@nestjs/common';
import type { NotificationStatus, NotificationType } from '@lg/contracts';
import { type Database, notifications } from '@lg/db';
import { and, desc, eq, gte, inArray, isNotNull, notInArray } from 'drizzle-orm';
import { DB_TOKEN } from '../../common/db/db.tokens.js';

export interface NotificationHistoryItem {
  id: string;
  type: NotificationType;
  title: string | null;
  body: string;
  status: NotificationStatus;
  createdAt: Date;
}

/** Yozishmaning oʻzida bor turlar — vaqt chizigʻida takrorlanmaydi (ADR 0012). */
const CHAT_TYPES: NotificationType[] = ['chat_message', 'chat_reply'];
const UNDELIVERED: NotificationStatus[] = ['failed', 'blocked'];

/**
 * ADR 0012 §5: bot shu odamga nima yuborgani — Xabarlar vaqt chizigʻi uchun faqat oʻqiladi.
 * Xodim kartasiga Reply — `telegram_message_id` orqali qaysi bildirishnoma ekanini topish.
 */
@Injectable()
export class NotificationHistoryService {
  constructor(@Inject(DB_TOKEN) private readonly db: Database) {}

  async historyFor(userId: string, limit: number): Promise<NotificationHistoryItem[]> {
    return this.db
      .select({
        id: notifications.id,
        type: notifications.type,
        title: notifications.title,
        body: notifications.body,
        status: notifications.status,
        createdAt: notifications.createdAt,
      })
      .from(notifications)
      .where(and(eq(notifications.userId, userId), notInArray(notifications.type, CHAT_TYPES)))
      .orderBy(desc(notifications.createdAt))
      .limit(limit);
  }

  /** `since` dan beri bot xabari yetib bormagan foydalanuvchilar. */
  async undeliveredUsers(userIds: string[], since: Date): Promise<Set<string>> {
    if (userIds.length === 0) return new Set();
    const rows = await this.db
      .selectDistinct({ userId: notifications.userId })
      .from(notifications)
      .where(
        and(
          inArray(notifications.userId, userIds),
          inArray(notifications.status, UNDELIVERED),
          gte(notifications.createdAt, since),
        ),
      );
    return new Set(rows.map((r) => r.userId));
  }

  /** Javoblar (`chat_reply`) yetgan-yetmagani — `dedupeKey` boʻyicha (T-561). */
  async statusesOf(dedupeKeys: readonly string[]): Promise<Map<string, NotificationStatus>> {
    if (dedupeKeys.length === 0) return new Map();
    const rows = await this.db
      .select({ key: notifications.dedupeKey, status: notifications.status })
      .from(notifications)
      .where(inArray(notifications.dedupeKey, [...dedupeKeys]));
    return new Map(rows.flatMap((r) => (r.key ? [[r.key, r.status] as const] : [])));
  }

  /** Xodim Telegram'da Reply qilgan xabar — shu chatga yuborilgan `type` bildirishnomasi. */
  async findByTelegramMessage(chatId: string, messageId: bigint, type: NotificationType) {
    const [row] = await this.db
      .select({
        id: notifications.id,
        userId: notifications.userId,
        payload: notifications.payload,
      })
      .from(notifications)
      .where(
        and(
          eq(notifications.recipient, chatId),
          eq(notifications.telegramMessageId, messageId),
          isNotNull(notifications.telegramMessageId),
          eq(notifications.type, type),
        ),
      )
      .orderBy(desc(notifications.createdAt))
      .limit(1);
    return row ?? null;
  }
}

import { CHAT_CHANNELS, CHAT_DIRECTIONS, CHAT_MEDIA_KINDS } from '@lg/contracts';
import { sql } from 'drizzle-orm';
import { bigint, check, index, pgTable, text, uuid } from 'drizzle-orm/pg-core';
import { createdAt, oneOf, primaryUuid, tstz, updatedAt } from './common.js';
import { branchId } from './org.js';
import { files } from './system.js';
import { users } from './users.js';

/**
 * Xabarlar (ADR 0012): suhbat egasi — ota-ona yoki oʻquvchi foydalanuvchisi. Bitta egaga bitta
 * qator; «javob kutilyapti» shu yerda (xabarlar oʻzgarmaydi).
 */
export const chatThreads = pgTable(
  'chat_threads',
  {
    userId: uuid('user_id')
      .primaryKey()
      .references(() => users.id, { onDelete: 'restrict' }),
    branchId: branchId(),
    lastMessageAt: tstz('last_message_at').notNull(),
    /** Egasining javobsiz birinchi xabari vaqti; xodim javobi yoki «Javob shart emas» — null. */
    waitingSince: tstz('waiting_since'),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index('chat_threads_last_message_idx').on(t.lastMessageAt),
    index('chat_threads_waiting_idx')
      .on(t.waitingSince)
      .where(sql`${t.waitingSince} IS NOT NULL`),
  ],
);

/** Yozishma xabari — oʻzgarmaydi (`forbid_mutation()`), tuzatish yoʻq. */
export const chatMessages = pgTable(
  'chat_messages',
  {
    id: primaryUuid(),
    branchId: branchId(),
    threadUserId: uuid('thread_user_id')
      .notNull()
      .references(() => chatThreads.userId, { onDelete: 'restrict' }),
    direction: text('direction', { enum: CHAT_DIRECTIONS }).notNull(),
    /** `out` — javob bergan xodim; `in` — egasining oʻzi. */
    authorId: uuid('author_id')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    text: text('text'),
    mediaKind: text('media_kind', { enum: CHAT_MEDIA_KINDS }),
    /** Telegram `file_id` — fayl bizda saqlanmaydi. */
    mediaFileId: text('media_file_id'),
    /** Ilovadan biriktirilgan rasm/PDF (📎, T-560) — oʻz omborimizda; botdan kelganda boʻsh. */
    fileId: uuid('file_id').references(() => files.id, { onDelete: 'restrict' }),
    fileName: text('file_name'),
    channel: text('channel', { enum: CHAT_CHANNELS }).notNull(),
    /** Botga kelgan asl xabar (xodim javobida — nusxalash uchun). */
    telegramChatId: bigint('telegram_chat_id', { mode: 'bigint' }),
    telegramMessageId: bigint('telegram_message_id', { mode: 'bigint' }),
    createdAt: createdAt(),
  },
  (t) => [
    index('chat_messages_thread_created_idx').on(t.threadUserId, t.createdAt),
    check('chat_messages_direction_check', oneOf(t.direction, CHAT_DIRECTIONS)),
    check('chat_messages_channel_check', oneOf(t.channel, CHAT_CHANNELS)),
    check(
      'chat_messages_media_kind_check',
      sql`${t.mediaKind} IS NULL OR ${oneOf(t.mediaKind, CHAT_MEDIA_KINDS)}`,
    ),
    check(
      'chat_messages_content_check',
      sql`${t.text} IS NOT NULL OR ${t.mediaFileId} IS NOT NULL OR ${t.fileId} IS NOT NULL`,
    ),
  ],
);

export type ChatThreadRow = typeof chatThreads.$inferSelect;
export type ChatMessageRow = typeof chatMessages.$inferSelect;
export type NewChatMessageRow = typeof chatMessages.$inferInsert;

import { sql } from 'drizzle-orm';
import {
  bigint,
  boolean,
  check,
  index,
  pgTable,
  text,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { createdAt, oneOf, primaryUuid, tstz } from './common.js';
import { joinInvites } from './join-invites.js';
import { students } from './students.js';
import { users } from './users.js';

export const STUDENT_JOIN_STATUSES = ['pending', 'approved', 'rejected'] as const;

/**
 * T-229 (Q-131): botga havolasiz kelgan — oʻquvchi. Ism-familiya va raqam yoziladi; raqam
 * bazadagi oʻquvchiga (Telegram tasdiqlagan) mos kelmasa — ustoz/admin botdagi kartada hal qiladi:
 * bazadagi oʻquvchiga bogʻlash, guruhga yangi oʻquvchi qilib qoʻshish yoki rad etish.
 */
export const studentJoinRequests = pgTable(
  'student_join_requests',
  {
    id: primaryUuid(),
    telegramId: bigint('telegram_id', { mode: 'bigint' }).notNull(),
    telegramUsername: text('telegram_username'),
    fullName: text('full_name').notNull(),
    phone: text('phone').notNull(),
    /** `false` — raqam qoʻlda yozilgan (Telegram tasdiqlamagan, Q-130). */
    phoneVerified: boolean('phone_verified').notNull(),
    status: text('status', { enum: STUDENT_JOIN_STATUSES }).notNull().default('pending'),
    /** T-558: qaysi havola (QR) orqali kelgan — xodimga oʻsha oʻquvchi yoki guruh taklif qilinadi. */
    inviteId: uuid('invite_id').references(() => joinInvites.id, { onDelete: 'set null' }),
    studentId: uuid('student_id').references(() => students.id, { onDelete: 'set null' }),
    resolvedBy: uuid('resolved_by').references(() => users.id, { onDelete: 'restrict' }),
    resolvedAt: tstz('resolved_at'),
    createdAt: createdAt(),
  },
  (t) => [
    // Bir Telegram'dan bitta kutilayotgan soʻrov (qayta yuborilsa — yangilanadi)
    uniqueIndex('student_join_requests_pending_uq')
      .on(t.telegramId)
      .where(sql`${t.status} = 'pending'`),
    index('student_join_requests_status_idx').on(t.status),
    check('student_join_requests_status_check', oneOf(t.status, STUDENT_JOIN_STATUSES)),
  ],
);

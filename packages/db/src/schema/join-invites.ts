import { sql } from 'drizzle-orm';
import { check, index, pgTable, text, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { createdAt, oneOf, primaryUuid, tstz } from './common.js';
import { groups } from './groups.js';
import { students } from './students.js';
import { users } from './users.js';

export const JOIN_INVITE_KINDS = ['student', 'group'] as const;

/**
 * T-558 (Q-147): oʻquvchining oʻzi uchun va butun guruh uchun havola (QR). Ota-onaniki —
 * `guardian_invites` (alohida: havola turini almashtirib, ota-ona boʻlib kirib boʻlmasin).
 * Bazada faqat token xeshi. `student` — bir martalik (`used_at`); `group` — koʻp kishiga, guruhda
 * bittasi amalda, almashtirilsa yoki oʻchirilsa `disabled_at`.
 */
export const joinInvites = pgTable(
  'join_invites',
  {
    id: primaryUuid(),
    kind: text('kind', { enum: JOIN_INVITE_KINDS }).notNull(),
    studentId: uuid('student_id').references(() => students.id, { onDelete: 'cascade' }),
    groupId: uuid('group_id').references(() => groups.id, { onDelete: 'cascade' }),
    tokenHash: text('token_hash').notNull(),
    createdBy: uuid('created_by')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    expiresAt: tstz('expires_at').notNull(),
    usedAt: tstz('used_at'),
    disabledAt: tstz('disabled_at'),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex('join_invites_token_hash_uq').on(t.tokenHash),
    uniqueIndex('join_invites_group_active_uq')
      .on(t.groupId)
      .where(sql`${t.disabledAt} IS NULL`),
    index('join_invites_student_id_idx').on(t.studentId),
    check('join_invites_kind_check', oneOf(t.kind, JOIN_INVITE_KINDS)),
    check(
      'join_invites_target_check',
      sql`(${t.kind} = 'student') = (${t.studentId} IS NOT NULL) AND (${t.kind} = 'group') = (${t.groupId} IS NOT NULL)`,
    ),
  ],
);

export type JoinInviteRow = typeof joinInvites.$inferSelect;

import { index, pgTable, text, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { createdAt, primaryUuid, tstz } from './common.js';
import { guardians, students } from './students.js';
import { users } from './users.js';

/**
 * Ota-onani havola bilan taklif qilish (T-222, Q-129): oʻquvchi, ustoz yoki admin havola yaratadi,
 * ota-ona botda raqamini ulashib — admin tasdigʻisiz — farzandiga bogʻlanadi.
 * Token faqat xesh (SHA-256) holida; bir martalik (`used_at`), 7 kun amal qiladi.
 */
export const guardianInvites = pgTable(
  'guardian_invites',
  {
    id: primaryUuid(),
    studentId: uuid('student_id')
      .notNull()
      .references(() => students.id, { onDelete: 'cascade' }),
    tokenHash: text('token_hash').notNull(),
    createdBy: uuid('created_by')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    expiresAt: tstz('expires_at').notNull(),
    usedAt: tstz('used_at'),
    usedGuardianId: uuid('used_guardian_id').references(() => guardians.id, {
      onDelete: 'set null',
    }),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex('guardian_invites_token_hash_uq').on(t.tokenHash),
    index('guardian_invites_student_id_idx').on(t.studentId),
  ],
);

import { sql } from 'drizzle-orm';
import { boolean, check, date, index, pgTable, primaryKey, text, uuid } from 'drizzle-orm/pg-core';
import { createdAt, primaryUuid, updatedAt } from './common.js';
import { groups } from './groups.js';
import { branches } from './org.js';
import { students } from './students.js';
import { users } from './users.js';

// Boʻlim ilovadan olib tashlangan (T-625); jadval va yozuvlar saqlanadi.
const ORAL_TOPIC_MAX = 200;
const ORAL_NOTE_MAX = 300;

/** T-319 «Savol-javob» (BR-48): ustoz yozgan mavzu, guruh va sana. */
export const oralChecks = pgTable(
  'oral_checks',
  {
    id: primaryUuid(),
    branchId: uuid('branch_id')
      .notNull()
      .references(() => branches.id, { onDelete: 'restrict' }),
    groupId: uuid('group_id')
      .notNull()
      .references(() => groups.id, { onDelete: 'cascade' }),
    topic: text('topic').notNull(),
    date: date('date').notNull(),
    createdBy: uuid('created_by')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index('oral_checks_group_date_idx').on(t.groupId, t.date),
    check(
      'oral_checks_topic_check',
      sql`char_length(${t.topic}) BETWEEN 1 AND ${sql.raw(String(ORAL_TOPIC_MAX))}`,
    ),
  ],
);

/** Bitta o'quvchining belgisi; qatnashmagan — yozuv yo'q. */
export const oralCheckMarks = pgTable(
  'oral_check_marks',
  {
    checkId: uuid('check_id')
      .notNull()
      .references(() => oralChecks.id, { onDelete: 'cascade' }),
    studentId: uuid('student_id')
      .notNull()
      .references(() => students.id, { onDelete: 'cascade' }),
    passed: boolean('passed').notNull(),
    note: text('note'),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    primaryKey({ columns: [t.checkId, t.studentId] }),
    index('oral_check_marks_student_idx').on(t.studentId),
    check(
      'oral_check_marks_note_check',
      sql`${t.note} IS NULL OR char_length(${t.note}) <= ${sql.raw(String(ORAL_NOTE_MAX))}`,
    ),
  ],
);

export type OralCheckRow = typeof oralChecks.$inferSelect;
export type OralCheckMarkRow = typeof oralCheckMarks.$inferSelect;

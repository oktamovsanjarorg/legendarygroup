import { ABSENCE_REASON_BY, ABSENCE_REASON_KINDS } from '@lg/contracts';
import { sql } from 'drizzle-orm';
import { check, index, pgTable, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { createdAt, oneOf, primaryUuid, updatedAt } from './common.js';
import { lessons } from './lessons.js';
import { students } from './students.js';
import { users } from './users.js';

/**
 * BR-31a: «Nega kelmadi?» soʻrovi — bitta dars va oʻquvchiga bitta. Qatori yoʻq «kelmadi» (bu
 * imkoniyatdan oldingi darslar, botda hech kimi yoʻq oʻquvchi) hech qachon soʻralmaydi.
 */
export const absenceAsks = pgTable(
  'absence_asks',
  {
    id: primaryUuid(),
    lessonId: uuid('lesson_id')
      .notNull()
      .references(() => lessons.id, { onDelete: 'cascade' }),
    studentId: uuid('student_id')
      .notNull()
      .references(() => students.id, { onDelete: 'cascade' }),
    askedAt: timestamp('asked_at', { withTimezone: true }).notNull(),
    /** Ertasi kungi yagona takror soʻrov. */
    remindedAt: timestamp('reminded_at', { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex('absence_asks_lesson_student_idx').on(t.lessonId, t.studentId),
    index('absence_asks_student_idx').on(t.studentId),
    index('absence_asks_open_idx')
      .on(t.askedAt)
      .where(sql`${t.remindedAt} IS NULL`),
  ],
);

/** Javoblar: har kishidan bittadan (qayta javob — oʻzinikini almashtiradi). */
export const absenceReasons = pgTable(
  'absence_reasons',
  {
    id: primaryUuid(),
    askId: uuid('ask_id')
      .notNull()
      .references(() => absenceAsks.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    /** Javob paytidagi qarindoshligi («onasi aytdi»). */
    saidBy: text('said_by', { enum: ABSENCE_REASON_BY }).notNull(),
    kind: text('kind', { enum: ABSENCE_REASON_KINDS }).notNull(),
    text: text('text'),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    uniqueIndex('absence_reasons_ask_user_idx').on(t.askId, t.userId),
    index('absence_reasons_user_idx').on(t.userId),
    check('absence_reasons_said_by_check', oneOf(t.saidBy, ABSENCE_REASON_BY)),
    check('absence_reasons_kind_check', oneOf(t.kind, ABSENCE_REASON_KINDS)),
    check('absence_reasons_text_check', sql`(${t.kind} = 'other') = (${t.text} IS NOT NULL)`),
  ],
);

export type AbsenceAskRow = typeof absenceAsks.$inferSelect;
export type AbsenceReasonRow = typeof absenceReasons.$inferSelect;

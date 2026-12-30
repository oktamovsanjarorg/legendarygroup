import { index, integer, pgTable, text, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { createdAt, primaryUuid, updatedAt } from './common.js';
import { students } from './students.js';
import { users } from './users.js';

/**
 * T-588 (BR-35): Exceldagi «shu bolami?» savoliga «Ha» deyilgan javob — ustoz doirasi + fayldagi ism va kod →
 * oʻquvchi. Xato boʻlsa qator oʻchiriladi (audit bilan), shuning uchun bu ledger emas.
 */
export const excelNameMatches = pgTable(
  'excel_name_matches',
  {
    id: primaryUuid(),
    /** Guruhning asosiy ustozi (titul kodlari shuniki); ustozsiz boʻlsa — saqlagan xodim. */
    ownerId: uuid('owner_id')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    /** Fayldagi ismning solishtirma koʻrinishi (`nameKey`). */
    nameKey: text('name_key').notNull(),
    /** Fayldagi kod; 0 — faylda kod yoʻq. */
    fileCode: integer('file_code').notNull(),
    studentId: uuid('student_id')
      .notNull()
      .references(() => students.id, { onDelete: 'cascade' }),
    createdBy: uuid('created_by')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    uniqueIndex('excel_name_matches_owner_file_uq').on(t.ownerId, t.nameKey, t.fileCode),
    index('excel_name_matches_student_id_idx').on(t.studentId),
  ],
);

import { ARCHIVE_KINDS, type ArchiveSummary } from '@lg/contracts';
import { check, index, jsonb, pgTable, text, uuid } from 'drizzle-orm/pg-core';
import { createdAt, oneOf, primaryUuid, tstz } from './common.js';
import { users } from './users.js';

/** Baza cheklovi: olib tashlangan savol-javob turi ham qoladi — migratsiyasiz (T-625). */
const DB_KINDS = ['expense', 'contract', 'oral_check', 'payment_card', 'enrollment'] as const;

/**
 * T-605: «oʻchirish» — yozuv asl jadvaldan shu yerga koʻchadi (hisob-kitobga kirmaydi) va
 * qaytarilsa qayta yoziladi. Arxiv qatori oʻchirilmaydi (`lg_app` da DELETE yoʻq).
 */
export const archivedRecords = pgTable(
  'archived_records',
  {
    id: primaryUuid(),
    kind: text('kind', { enum: ARCHIVE_KINDS }).notNull(),
    entityId: uuid('entity_id').notNull(),
    summary: jsonb('summary').$type<ArchiveSummary>().notNull(),
    payload: jsonb('payload').notNull(),
    archivedBy: uuid('archived_by').references(() => users.id, { onDelete: 'set null' }),
    createdAt: createdAt(),
    restoredAt: tstz('restored_at'),
    restoredBy: uuid('restored_by').references(() => users.id, { onDelete: 'set null' }),
  },
  (t) => [
    index('archived_records_kind_idx').on(t.kind, t.createdAt),
    index('archived_records_archived_by_idx').on(t.archivedBy),
    index('archived_records_restored_by_idx').on(t.restoredBy),
    check('archived_records_kind_check', oneOf(t.kind, DB_KINDS)),
  ],
);

import type { TestItem } from '@lg/contracts';
import type { TestRow } from '@lg/db';

/** `tests` qatori → API javobi (T-197: utest maydonlari bilan). */
export function mapTestRow(row: TestRow): TestItem {
  return {
    id: row.id,
    branchId: row.branchId,
    groupId: row.groupId,
    title: row.title,
    date: row.date,
    maxScore: row.maxScore,
    sections: row.sections ?? [],
    status: row.status,
    publishedAt: row.publishedAt ? new Date(row.publishedAt).toISOString() : null,
    source: row.source,
    externalCode: row.externalCode,
    externalLink: row.externalLink,
    externalSyncedAt: row.externalSyncedAt ? row.externalSyncedAt.toISOString() : null,
    createdBy: row.createdBy,
    createdAt: new Date(row.createdAt).toISOString(),
    updatedAt: new Date(row.updatedAt).toISOString(),
  };
}

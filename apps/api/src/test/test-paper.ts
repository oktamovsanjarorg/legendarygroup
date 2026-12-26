import { randomUUID } from 'node:crypto';
import { type Database, files, tests } from '@lg/db';
import { eq } from 'drizzle-orm';

/** Savollar fayli yozuvi (S3'siz) — test faqat fayl bilan ochiladi (T-535). */
export async function paperFile(db: Database): Promise<string> {
  const [f] = await db
    .insert(files)
    .values({
      s3Key: `test/${randomUUID()}`,
      mime: 'application/pdf',
      size: 10,
      sha256: 'c'.repeat(64),
      purpose: 'test_paper',
    })
    .returning();
  if (!f) throw new Error('fayl yozilmadi');
  return f.id;
}

export async function attachPaper(db: Database, testId: string): Promise<void> {
  await db
    .update(tests)
    .set({ fileId: await paperFile(db) })
    .where(eq(tests.id, testId));
}

import { auditLogs, closeDb, createDb, type Database, files } from '@lg/db';
import { eq } from 'drizzle-orm';
import { createHash } from 'node:crypto';
import { uuidv7 } from 'uuidv7';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { StorageService } from '../../common/storage/storage.service.js';
import { createRealTestApp, type TestApp } from '../../test/test-app.js';
import { FilesRetentionService } from './files-retention.service.js';

let t: TestApp;
let db: Database;

beforeAll(async () => {
  t = await createRealTestApp();
  db = createDb(t.db.url, { max: 2 });
});
afterAll(async () => {
  const storage = t.app.get(StorageService);
  for (const f of await db.select().from(files))
    await storage.remove(f.s3Key).catch(() => undefined);
  await closeDb(db);
  await t.close();
});

/** Omborga yozilgan fayl va uning qatori (`createdAt` — ixtiyoriy). */
async function stored(purpose: string, createdAt: Date) {
  const id = uuidv7();
  const body = Buffer.from(`fayl ${id}`);
  const key = `test/retention/${id}.pdf`;
  await t.app.get(StorageService).write(key, body, 'application/pdf');
  await db.insert(files).values({
    id,
    s3Key: key,
    mime: 'application/pdf',
    size: body.length,
    sha256: createHash('sha256').update(body).digest('hex'),
    uploadedBy: null,
    purpose,
    createdAt,
  });
  return { id, key };
}

describe('Hisobot fayllarini tozalash (ADR 0011, T-215)', () => {
  it('30 kundan eski report_export — ombordan va bazadan; yangisi va boshqa maqsad — qoladi', async () => {
    const now = Date.now();
    const old = await stored('report_export', new Date(now - 31 * 86_400_000));
    const fresh = await stored('report_export', new Date(now - 86_400_000));
    const logo = await stored('center_logo', new Date(now - 400 * 86_400_000));
    const svc = t.app.get(FilesRetentionService);

    expect(await svc.purgeExports()).toBe(1);
    const left = (await db.select({ id: files.id }).from(files)).map((f) => f.id);
    expect(left).toEqual(expect.arrayContaining([fresh.id, logo.id]));
    expect(left).not.toContain(old.id);
    const storage = t.app.get(StorageService);
    expect(await storage.read(old.key, 1024)).toBeNull();
    expect(await storage.read(fresh.key, 1024)).not.toBeNull();

    const [log] = await db.select().from(auditLogs).where(eq(auditLogs.action, 'file.purge'));
    expect(log?.after).toMatchObject({ purpose: 'report_export', count: 1 });

    // Qayta ishga tushirish xavfsiz: o'chiradigani yo'q, audit ham yozilmaydi.
    expect(await svc.purgeExports()).toBe(0);
    expect(
      await db.select().from(auditLogs).where(eq(auditLogs.action, 'file.purge')),
    ).toHaveLength(1);
  });
});

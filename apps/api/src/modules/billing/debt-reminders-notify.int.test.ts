import {
  closeDb,
  createDb,
  type Database,
  guardians,
  invoices,
  ledgerEntries,
  notifications,
  seed,
  studentGuardians,
  students,
  users,
} from '@lg/db';
import { addDays, formatDateToYmd } from '@lg/domain';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createUserWithRole } from '../../test/role-tokens.js';
import { createRealTestApp, type TestApp } from '../../test/test-app.js';
import { DebtRemindersService } from './debt-reminders.service.js';

/** T-191, BR-21: eslatma «Xabar oladi» yoqilgan ota-onaga (asosiysi o'chirgan bo'lsa — keyingisiga). */
const TODAY = formatDateToYmd(new Date());

let t: TestApp;
let db: Database;
let primaryUserId = '';
let secondUserId = '';

beforeAll(async () => {
  t = await createRealTestApp();
  await seed(t.db.url, { withTestDirector: false });
  db = createDb(t.db.url, { max: 2 });
  const [s] = await db
    .insert(students)
    .values({ fullName: 'Nodir Aliyev', searchName: 'nodir aliyev' })
    .returning();
  primaryUserId = await createUserWithRole(db, 'guardian', '+998901910101');
  secondUserId = await createUserWithRole(db, 'guardian', '+998901910102');
  await db.update(users).set({ telegramId: 7_019_201n }).where(eq(users.id, primaryUserId));
  await db.update(users).set({ telegramId: 7_019_202n }).where(eq(users.id, secondUserId));
  const [g1, g2] = await db
    .insert(guardians)
    .values([
      { fullName: 'Ali Aliyev', phone: '+998901910101', userId: primaryUserId },
      { fullName: 'Zarina Aliyeva', phone: '+998901910102', userId: secondUserId },
    ])
    .returning();
  await db.insert(studentGuardians).values([
    { studentId: s!.id, guardianId: g1!.id, relation: 'father', isPrimary: true, notify: false },
    { studentId: s!.id, guardianId: g2!.id, relation: 'mother', isPrimary: false, notify: true },
  ]);
  const dueDate = addDays(TODAY, -3);
  const [inv] = await db
    .insert(invoices)
    .values({ studentId: s!.id, period: dueDate.slice(0, 7), dueDate, total: 400_000n })
    .returning();
  await db.insert(ledgerEntries).values({
    studentId: s!.id,
    entryType: 'invoice',
    amount: 400_000n,
    refTable: 'invoices',
    refId: inv!.id,
  });
});

afterAll(async () => {
  await closeDb(db);
  await t.close();
});

describe('BR-21: qarz eslatmasi va «Xabar oladi» belgisi (T-191)', () => {
  it('asosiy ota-ona «Xabar oladi»ni oʻchirgan — eslatma ikkinchisiga ketadi', async () => {
    expect((await t.app.get(DebtRemindersService).processScheduledReminders()).sentCount).toBe(1);
    const sent = await db
      .select({ userId: notifications.userId })
      .from(notifications)
      .where(eq(notifications.type, 'billing_reminder'));
    expect(sent).toEqual([{ userId: secondUserId }]);
  });
});

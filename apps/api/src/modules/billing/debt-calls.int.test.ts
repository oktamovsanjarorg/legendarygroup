import { DEFAULT_BRANCH_ID, type DebtorListResponse, type RoleCode } from '@lg/contracts';
import {
  closeDb,
  courses,
  createDb,
  type Database,
  enrollmentFreezes,
  enrollments,
  files,
  groups,
  guardians,
  invoices,
  ledgerEntries,
  notifications,
  paymentSubmissions,
  seed,
  studentGuardians,
  students,
  users,
} from '@lg/db';
import { addDays, type Clock, formatDateToYmd } from '@lg/domain';
import { eq, like } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { CLOCK_TOKEN } from '../../common/clock/clock.tokens.js';
import { createUserWithRole, tokensForAllRoles } from '../../test/role-tokens.js';
import { createRealTestApp, type TestApp } from '../../test/test-app.js';
import { DebtRemindersService } from './debt-reminders.service.js';

/** BR-21 (2026-12-30): matn, chek tekshiruvda, 4 haftadan keyin direktorga qoʻngʻiroq. */
const DUE = '2027-03-01';

let t: TestApp;
let db: Database;
let tokens: Map<RoleCode, string>;
let today = DUE;
let seq = 0;

const run = async (day: string) => {
  today = day;
  return (await t.app.get(DebtRemindersService).processScheduledReminders()).sentCount;
};
const bodies = async (type: 'billing_reminder' | 'staff_task') =>
  (await db.select().from(notifications).where(eq(notifications.type, type))).map((n) => n.body);
const calls = async () => (await bodies('staff_task')).filter((b) => b.startsWith('Qoʻngʻiroq'));

async function addInvoice(studentId: string, dueDate: string, total = 600_000n) {
  const [inv] = await db
    .insert(invoices)
    .values({ studentId, period: dueDate.slice(0, 7), dueDate, total, status: 'open' })
    .returning();
  await db.insert(ledgerEntries).values({
    studentId,
    entryType: 'invoice',
    amount: total,
    refTable: 'invoices',
    refId: inv!.id,
  });
}

async function addStudent(fullName: string) {
  const phone = `+99890777${String(++seq).padStart(4, '0')}`;
  const [s] = await db
    .insert(students)
    .values({ fullName, searchName: fullName.toLowerCase() })
    .returning();
  const userId = await createUserWithRole(db, 'guardian', phone);
  await db
    .update(users)
    .set({ telegramId: BigInt(880_000 + seq) })
    .where(eq(users.id, userId));
  const [g] = await db
    .insert(guardians)
    .values({ fullName: `Ota ${seq}`, phone, userId })
    .returning();
  await db
    .insert(studentGuardians)
    .values({ studentId: s!.id, guardianId: g!.id, relation: 'mother', isPrimary: true });
  return { studentId: s!.id, guardianId: g!.id, userId };
}

async function addReceipt(who: { studentId: string; guardianId: string; userId: string }) {
  const [file] = await db
    .insert(files)
    .values({
      s3Key: `receipt-${++seq}`,
      sha256: seq.toString(16).padStart(64, '0'),
      mime: 'image/jpeg',
      size: 1,
      purpose: 'payment_receipt',
      uploadedBy: who.userId,
    })
    .returning();
  const [row] = await db
    .insert(paymentSubmissions)
    // Qarzning bir qismigina
    .values({ ...who, amountClaimed: 1_000n, fileId: file!.id })
    .returning();
  return row!.id;
}

beforeAll(async () => {
  t = await createRealTestApp();
  await seed(t.db.url, { withTestDirector: false });
  db = createDb(t.db.url, { max: 2 });
  tokens = await tokensForAllRoles(t, db);
  const director = await createUserWithRole(db, 'director', '+998907779999');
  await db.update(users).set({ telegramId: 999_001n }).where(eq(users.id, director));
  const clock = t.app.get<Clock>(CLOCK_TOKEN);
  vi.spyOn(clock, 'today').mockImplementation(() => today);
  // Haqiqiy kunga oʻtilganda (HTTP soʻrovlari) soat ham haqiqiy: aks holda 00:00–08:30 oraligʻida
  // token «muddati oʻtgan» boʻlib qoladi.
  vi.spyOn(clock, 'now').mockImplementation(() =>
    today === formatDateToYmd(new Date()) ? new Date() : new Date(`${today}T08:30:00+05:00`),
  );
});

beforeEach(async () => {
  await db.delete(notifications);
  await db.delete(paymentSubmissions);
  // Ledger oʻzgarmaydi — har testda yangi oʻquvchilar; eskilarini arxivlaymiz
  await db.update(students).set({ archivedAt: new Date() }).where(like(students.fullName, '%'));
});

afterAll(async () => {
  await closeDb(db);
  await t.close();
});

describe('BR-21: eslatma matni muddatga qarab', () => {
  it('oldin, muddat kuni, keyin; takror ishga tushish — ikkinchi xabar yoʻq', async () => {
    const a = await addStudent('Ali Valiyev');
    await addInvoice(a.studentId, DUE);
    expect(await run(addDays(DUE, -3))).toBe(1);
    expect(await run(DUE)).toBe(1);
    expect(await run(DUE)).toBe(0);
    expect(await run(addDays(DUE, 3))).toBe(1);
    const all = (await bodies('billing_reminder')).map((b) => b.replaceAll('\u00a0', ' ')).sort();
    const next =
      'Assalomu alaykum! Ali Valiyevning navbatdagi toʻlovi: 600 000 soʻm, 1-martgacha. Toʻlagan boʻlsangiz, chekni ilovadan yuboring.';
    expect(all).toEqual(
      [
        'Assalomu alaykum! Ali Valiyevning 600 000 soʻm toʻlovi kutilmoqda, muddati 1-mart edi. Toʻlagan boʻlsangiz, chekni ilovadan yuboring.',
        next,
        next,
      ].sort(),
    );
  });

  it('ikki hisob: oʻtgani va kelmagani alohida', async () => {
    const a = await addStudent('Ali Valiyev');
    await addInvoice(a.studentId, DUE);
    await addInvoice(a.studentId, '2027-04-01', 500_000n);
    expect(await run('2027-03-29')).toBe(1);
    const [body] = await bodies('billing_reminder');
    expect(body?.replaceAll('\u00a0', ' ')).toContain(
      'Ali Valiyevning 600 000 soʻm toʻlovi kutilmoqda, muddati 1-mart edi. Navbatdagi toʻlov: 500 000 soʻm, 1-aprelgacha.',
    );
  });
});

describe('BR-21: cheki tekshiruvda', () => {
  it('avtomatik eslatma kutadi, rad etilsa yana ketadi; qoʻlda toʻsilmaydi', async () => {
    const a = await addStudent('Ali Valiyev');
    await addInvoice(a.studentId, DUE);
    const receipt = await addReceipt(a);
    expect(await run(DUE)).toBe(0);
    expect(await bodies('billing_reminder')).toHaveLength(0);

    // HTTP soʻrovlari — haqiqiy kun bilan (token muddati soatga bogʻliq)
    today = formatDateToYmd(new Date());
    const headers = { authorization: `Bearer ${tokens.get('admin')!}` };
    const get = (url: string) => t.app.inject({ method: 'GET', url: `/api/${url}`, headers });
    const list = (await get('billing/debtors')).json<DebtorListResponse>();
    expect(list.items.find((i) => i.id === a.studentId)).toMatchObject({ receiptPending: true });
    expect((await get('billing/debtors/remind-preview')).json()).toMatchObject({
      items: [{ receiptPending: true }],
    });
    const manual = await t.app.inject({
      method: 'POST',
      url: `/api/billing/debtors/${a.studentId}/remind`,
      headers,
    });
    expect(manual.statusCode).toBe(201);

    await db
      .update(paymentSubmissions)
      .set({ status: 'rejected' })
      .where(eq(paymentSubmissions.id, receipt));
    expect(await run(addDays(DUE, 3))).toBe(1);
  });
});

describe('BR-21: 4 haftadan keyin direktorga qoʻngʻiroq', () => {
  it('27-kun — ota-onaga; 28-kun — direktorga bir marta; 29-kun — jim', async () => {
    const a = await addStudent('Ali Valiyev');
    await addInvoice(a.studentId, DUE);
    expect(await run(addDays(DUE, 27))).toBe(1);
    expect(await calls()).toEqual([]);
    expect(await run(addDays(DUE, 28))).toBe(0);
    expect(await run(addDays(DUE, 28))).toBe(0);
    expect(await run(addDays(DUE, 29))).toBe(0);
    expect(await calls()).toEqual([
      'Qoʻngʻiroq qiling: Ali Valiyev, toʻlov 4 haftadan beri kutilmoqda.',
    ]);
  });

  it('eski qarzlar — bitta roʻyxat; chek tekshiruvda, arxivda, muzlatilgan — yoʻq', async () => {
    const old = [await addStudent('Bek Aliyev'), await addStudent('Ali Valiyev')];
    for (const s of old) await addInvoice(s.studentId, DUE);
    await addInvoice(old[0]!.studentId, addDays(DUE, -31));
    const pending = await addStudent('Chek Kutuvchi');
    await addInvoice(pending.studentId, DUE);
    await addReceipt(pending);
    const archived = await addStudent('Arxiv Bola');
    await addInvoice(archived.studentId, DUE);
    await db
      .update(students)
      .set({ archivedAt: new Date() })
      .where(eq(students.id, archived.studentId));
    const frozen = await addStudent('Muzlagan Bola');
    await addInvoice(frozen.studentId, DUE);
    await freeze(frozen.studentId);

    await run('2027-06-01');
    expect(await calls()).toEqual([
      'Qoʻngʻiroq qiling, toʻlov 4 haftadan beri kutilmoqda:\n• Ali Valiyev\n• Bek Aliyev',
    ]);
  });

  it('yangi oy hisobining eslatmasi odatdagidek ishlaydi', async () => {
    const a = await addStudent('Ali Valiyev');
    await addInvoice(a.studentId, DUE);
    await addInvoice(a.studentId, '2027-04-01');
    expect(await run('2027-03-29')).toBe(1);
    expect(await run('2027-04-01')).toBe(1);
    expect(await calls()).toHaveLength(1);
  });
});

async function freeze(studentId: string) {
  const [course] = await db
    .insert(courses)
    .values({
      branchId: DEFAULT_BRANCH_ID,
      name: 'Kimyo',
      defaultMonthlyPrice: 600_000n,
      lessonDurationMin: 60,
    })
    .returning();
  const [group] = await db
    .insert(groups)
    .values({
      branchId: DEFAULT_BRANCH_ID,
      courseId: course!.id,
      name: 'Kimyo 1',
      monthlyPrice: 600_000n,
      maxStudents: 10,
      gradingConfig: {} as never,
      startDate: '2027-01-01',
    })
    .returning();
  const [e] = await db
    .insert(enrollments)
    .values({ studentId, groupId: group!.id, startDate: '2027-01-01' })
    .returning();
  await db
    .insert(enrollmentFreezes)
    .values({ enrollmentId: e!.id, fromDate: '2027-05-01', toDate: '2027-07-01', reason: 'safar' });
}

import { randomUUID } from 'node:crypto';
import { DEFAULT_BRANCH_ID } from '@lg/contracts';
import {
  closeDb,
  courses,
  createDb,
  type Database,
  enrollments,
  groups,
  invoiceLines,
  invoices,
  ledgerEntries,
  lessons,
  seed,
  students,
} from '@lg/db';
import { endOfMonth, formatDateToYmd } from '@lg/domain';
import { and, eq, inArray } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { expectMoneyInvariants } from '../../test/money-invariants.js';
import { createUserWithRole } from '../../test/role-tokens.js';
import { createRealTestApp, type TestApp } from '../../test/test-app.js';
import { BillingGeneratorService } from './billing-generator.service.js';
import { DebtWriteOffService } from './debt-write-off.service.js';
import { EnrollmentBillingService } from './enrollment-billing.service.js';
import { prevPeriodOf } from './month-close.service.js';
import { PaymentsService } from './payments.service.js';

/** D-01a: hisob yaratish oqimi BR bilan solishtirilganda topilgan farqlar (avval qizil edi). */
let t: TestApp;
let db: Database;
let teacher = '';
let director = '';
let courseId = '';
let hour = 8;
const period = formatDateToYmd(new Date()).slice(0, 7);
const prev = prevPeriodOf(period);
const beforePrev = prevPeriodOf(prev);
const ctx = () => ({
  actorId: director,
  actorRole: 'director' as const,
  ip: null,
  userAgent: null,
  requestId: null,
});

const generate = (p: string) => t.app.get(BillingGeneratorService).generateMonthlyInvoices(p);

async function group(monthlyPrice: bigint): Promise<string> {
  const [g] = await db
    .insert(groups)
    .values({
      branchId: DEFAULT_BRANCH_ID,
      courseId,
      name: `D01-${randomUUID().slice(0, 8)}`,
      monthlyPrice,
      maxStudents: 10,
      status: 'active',
      startDate: `${beforePrev}-01`,
      gradingConfig: { scale: '0_5', kinds: ['homework'] },
    })
    .returning();
  return g!.id;
}

async function student(fullName: string): Promise<string> {
  const [s] = await db
    .insert(students)
    .values({ branchId: DEFAULT_BRANCH_ID, fullName, searchName: fullName.toLowerCase() })
    .returning();
  return s!.id;
}

async function enroll(studentId: string, groupId: string, startDate: string): Promise<string> {
  const [e] = await db.insert(enrollments).values({ studentId, groupId, startDate }).returning();
  return e!.id;
}

/** Oyda 12 dars, birinchisi markaz tomonidan bekor qilingan (BR-5: 1/12 kredit). */
async function lessonsWithCancelled(groupId: string, p: string): Promise<void> {
  hour += 1; // bitta ustoz — dars vaqtlari kesishmasin
  const at = (h: number) => `${String(h).padStart(2, '0')}:00`;
  await db.insert(lessons).values(
    Array.from({ length: 12 }, (_, i) => ({
      groupId,
      date: `${p}-${String(2 + i * 2).padStart(2, '0')}`,
      startTime: at(hour),
      endTime: at(hour + 1),
      teacherId: teacher,
      ...(i === 0
        ? { status: 'cancelled' as const, cancelSource: 'manual' as const, cancelledAt: new Date() }
        : {}),
    })),
  );
}

async function tuition(studentId: string, p: string): Promise<Record<string, bigint>> {
  const rows = await db
    .select({ groupId: enrollments.groupId, amount: invoiceLines.amount })
    .from(invoiceLines)
    .innerJoin(invoices, eq(invoices.id, invoiceLines.invoiceId))
    .innerJoin(enrollments, eq(enrollments.id, invoiceLines.enrollmentId))
    .where(and(eq(invoices.studentId, studentId), eq(invoices.period, p)));
  expect(new Set(rows.map((r) => r.groupId)).size).toBe(rows.length);
  return Object.fromEntries(rows.map((r) => [r.groupId, r.amount]));
}

beforeAll(async () => {
  t = await createRealTestApp();
  await seed(t.db.url, { withTestDirector: false });
  db = createDb(t.db.url, { max: 2 });
  teacher = await createUserWithRole(db, 'teacher');
  director = await createUserWithRole(db, 'director');
  const [c] = await db
    .insert(courses)
    .values({
      branchId: DEFAULT_BRANCH_ID,
      name: 'D01',
      defaultMonthlyPrice: 600_000n,
      lessonDurationMin: 60,
    })
    .returning();
  courseId = c!.id;
});

afterAll(async () => {
  await expectMoneyInvariants(db);
  await closeDb(db);
  await t.close();
});

describe('D-01a: hisob yaratish oqimi', () => {
  it('BR-5: davom ettirilgan guruh qatoriga boshqa guruh krediti ikkinchi marta tushmaydi', async () => {
    const [a, b] = [await group(600_000n), await group(400_000n)];
    const s = await student('Ikki Guruhli');
    await enroll(s, a, `${beforePrev}-01`);
    const inB = await enroll(s, b, `${beforePrev}-01`);
    await lessonsWithCancelled(a, prev);
    await generate(prev);
    await db.update(groups).set({ status: 'paused' }).where(eq(groups.id, b));
    await generate(period);
    expect(await tuition(s, period)).toEqual({ [a]: 550_000n });

    await db.update(groups).set({ status: 'active' }).where(eq(groups.id, b));
    const resumed = t.app.get(EnrollmentBillingService);
    await db.transaction((tx) => resumed.billFirstMonth(tx, inB, `${period}-01`));
    expect(await tuition(s, period)).toEqual({ [a]: 550_000n, [b]: 400_000n });
  });

  it('BR-2, BR-6: hisobi bor oʻquvchining yozilmagan guruhi qayta ishga tushganda qoʻshiladi (bir marta)', async () => {
    const [a, b] = [await group(600_000n), await group(400_000n)];
    const s = await student('Ikkinchi Guruh');
    await enroll(s, a, `${beforePrev}-01`);
    await lessonsWithCancelled(a, prev);
    await generate(prev);
    await generate(period);
    await enroll(s, b, `${period}-01`);
    await generate(period);
    await generate(period);
    expect(await tuition(s, period)).toEqual({ [a]: 550_000n, [b]: 400_000n });
    const [inv] = await db
      .select()
      .from(invoices)
      .where(and(eq(invoices.studentId, s), eq(invoices.period, period)));
    expect([inv?.total, inv?.status]).toEqual([950_000n, 'open']);
  });

  it('BR-4, Q-103: oy boshidan koʻchirilgan — hisob eski guruhda, qayta ishga tushish ikkinchisini yozmaydi', async () => {
    const [a, b] = [await group(600_000n), await group(400_000n)];
    const s = await student('Koʻchirilgan');
    const old = await enroll(s, a, `${beforePrev}-01`);
    await generate(period);
    await db
      .update(enrollments)
      .set({ endDate: endOfMonth(`${prev}-01`), endReason: 'transferred' })
      .where(eq(enrollments.id, old));
    await enroll(s, b, `${period}-01`);
    await generate(period);
    expect(await tuition(s, period)).toEqual({ [a]: 600_000n });
  });

  // Oxirgi: hisobdan chiqarish oyni butun markaz uchun yopadi.
  it('BR-5, BR-39: hisobdan chiqarilgan oyda berilgan kredit keyingi oyda takrorlanmaydi; ledger oʻzgarmaydi', async () => {
    const a = await group(600_000n);
    const s = await student('Hisobdan Chiqarilgan');
    await enroll(s, a, `${beforePrev}-01`);
    await lessonsWithCancelled(a, beforePrev);
    await generate(beforePrev);
    await t.app
      .get(PaymentsService)
      .createPayment(ctx(), { id: director, role: 'director' } as never, {
        studentId: s,
        amount: '600000',
        method: 'cash',
      });
    await generate(prev);
    expect(await tuition(s, prev)).toEqual({ [a]: 550_000n });
    const old = await db.select().from(ledgerEntries).where(eq(ledgerEntries.studentId, s));

    const writeOff = t.app.get(DebtWriteOffService);
    const { total } = await writeOff.preview(prev);
    await writeOff.writeOff(
      { throughPeriod: prev, reason: 'Noldan boshlash', expectedTotal: total },
      ctx(),
    );
    await generate(period);
    expect(await tuition(s, period)).toEqual({ [a]: 600_000n });

    const ids = old.map((l) => l.id);
    const after = await db.select().from(ledgerEntries).where(inArray(ledgerEntries.id, ids));
    expect(new Map(after.map((l) => [l.id, l]))).toEqual(new Map(old.map((l) => [l.id, l])));
  });
});

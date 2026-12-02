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
  lessons,
  seed,
  students,
} from '@lg/db';
import { and, eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createUserWithRole } from '../../test/role-tokens.js';
import { createRealTestApp, type TestApp } from '../../test/test-app.js';
import { expectMoneyInvariants } from '../../test/money-invariants.js';
import { BillingGeneratorService } from './billing-generator.service.js';

/**
 * T-190: BR-3 va BR-5 bitta maxraj (oydagi asl jadval bo'yicha oddiy darslar, bekor qilinganlari
 * bilan); kredit asosi — o'sha oy uchun undirilgan o'qish summasi (oldingi oy krediti ayrilmagan);
 * kredit — faqat o'quvchi a'zo bo'lgan kunlardagi darslar uchun.
 */
let t: TestApp;
let db: Database;
let fullId = '';
let joinerId = '';

const days = (period: string) =>
  Array.from({ length: 12 }, (_, i) => `${period}-${String(2 + i * 2).padStart(2, '0')}`);

async function tuition(studentId: string, period: string): Promise<bigint | undefined> {
  const [row] = await db
    .select({ amount: invoiceLines.amount })
    .from(invoiceLines)
    .innerJoin(invoices, eq(invoices.id, invoiceLines.invoiceId))
    .where(
      and(
        eq(invoices.studentId, studentId),
        eq(invoices.period, period),
        eq(invoiceLines.kind, 'tuition'),
      ),
    );
  return row?.amount;
}

beforeAll(async () => {
  t = await createRealTestApp();
  await seed(t.db.url, { withTestDirector: false });
  db = createDb(t.db.url, { max: 2 });
  const teacher = await createUserWithRole(db, 'teacher');
  const [c] = await db
    .insert(courses)
    .values({
      branchId: DEFAULT_BRANCH_ID,
      name: 'T190',
      defaultMonthlyPrice: 600000n,
      lessonDurationMin: 60,
    })
    .returning();
  const [g] = await db
    .insert(groups)
    .values({
      branchId: DEFAULT_BRANCH_ID,
      courseId: c!.id,
      name: 'T190-1',
      monthlyPrice: 600000n,
      maxStudents: 10,
      startDate: '2026-10-01',
      gradingConfig: { scale: '0_5', kinds: ['homework'] },
    })
    .returning();
  const [a, b] = await db
    .insert(students)
    .values([
      { branchId: DEFAULT_BRANCH_ID, fullName: 'Toʻliq Oy', searchName: 'toliq oy' },
      { branchId: DEFAULT_BRANCH_ID, fullName: 'Oy Oʻrtasi', searchName: 'oy ortasi' },
    ])
    .returning();
  fullId = a!.id;
  joinerId = b!.id;
  await db.insert(enrollments).values([
    { groupId: g!.id, studentId: fullId, startDate: '2026-10-01' },
    // 10-16 dan: 16, 18, 20, 22, 24 — 5 dars (12 tadan).
    { groupId: g!.id, studentId: joinerId, startDate: '2026-10-16' },
  ]);
  const rows = await db
    .insert(lessons)
    .values(
      [...days('2026-10'), ...days('2026-11')].map((date) => ({
        groupId: g!.id,
        date,
        startTime: '10:00',
        endTime: '11:00',
        teacherId: teacher,
      })),
    )
    .returning();
  const cancel = (date: string) =>
    db
      .update(lessons)
      .set({ status: 'cancelled', cancelSource: 'manual', cancelledAt: new Date() })
      .where(eq(lessons.id, rows.find((l) => l.date === date)!.id));
  await cancel('2026-10-02'); // a'zo bo'lmasidan oldin (joiner uchun kredit yo'q)
  await cancel('2026-10-20'); // ikkalasiga ham kredit
  await cancel('2026-11-02');
});

afterAll(async () => {
  await expectMoneyInvariants(db);
  await closeDb(db);
  await t.close();
});

describe('T-190: BR-3/BR-5 yagona maxraj, kredit asosi va a’zolik oynasi', () => {
  it('BR-3: oy o‘rtasida kelgan — oddiy darslar ulushi, bekor qilingani maxrajdan chiqmaydi', async () => {
    await t.app.get(BillingGeneratorService).generateMonthlyInvoices('2026-10');
    expect(await tuition(fullId, '2026-10')).toBe(600000n);
    // 5 / 12 × 600 000 = 250 000 (eski: bekor qilinganlarsiz 4 / 10 = 240 000).
    expect(await tuition(joinerId, '2026-10')).toBe(250000n);
  });

  it('BR-5: kredit faqat a’zolik kunlaridagi bekor qilingan darslar uchun', async () => {
    await t.app.get(BillingGeneratorService).generateMonthlyInvoices('2026-11');
    // To'liq oy: 2 / 12 × 600 000 = 100 000.
    expect(await tuition(fullId, '2026-11')).toBe(500000n);
    // Kelgan: faqat 10-20 — 1 / 5 × 250 000 = 50 000 (10-02 da hali a'zo emas edi).
    expect(await tuition(joinerId, '2026-11')).toBe(550000n);
  });

  it('BR-5: kredit asosi — undirilgan summa, oldingi oy krediti ayrilmasdan', async () => {
    await t.app.get(BillingGeneratorService).generateMonthlyInvoices('2026-12');
    // Noyabr uchun 600 000 undirilgan (500 000 — oktyabr krediti ayrilgani): 1 / 12 → 50 000.
    expect(await tuition(fullId, '2026-12')).toBe(550000n);
    expect(await tuition(joinerId, '2026-12')).toBe(550000n);
  });
});

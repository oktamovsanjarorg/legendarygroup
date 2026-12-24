import {
  auditLogs,
  closeDb,
  createDb,
  courses,
  type Database,
  enrollments,
  groups,
  invoiceLines,
  invoices,
  ledgerEntries,
  lessons,
  payments,
  seed,
  students,
} from '@lg/db';
import { createTempDb, type TempDb } from '@lg/db/testing';
import { SystemClock } from '@lg/domain';
import { eq, sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { AuditService, SYSTEM_ACTOR } from '../../common/audit/audit.service.js';
import { expectMoneyInvariants } from '../../test/money-invariants.js';
import { BillingBalanceRepository } from './billing-balance.repository.js';
import { BillingRepository } from './billing.repository.js';
import { ClosedMonthRepository } from './closed-month.repository.js';
import { DebtWriteOffRepository } from './debt-write-off.repository.js';
import { DebtWriteOffService } from './debt-write-off.service.js';
import { DiscountsRepository } from './discounts.repository.js';
import { MonthReopenService, reopenTotal } from './month-reopen.service.js';

/** 2026-12-22 (Toshkent) — prod'dagi holat nusxasi. */
class FixedClock extends SystemClock {
  override now(): Date {
    return new Date(this.at);
  }
  override today(): string {
    return this.at.slice(0, 10);
  }
  constructor(public at = '2026-12-03T10:00:00.000Z') {
    super();
  }
}

let temp: TempDb;
let db: Database;
/** CLI kabi bitta ulanish: tranzaksiya ichida boshqa ulanish kutilsa — test qotadi. */
let cliDb: Database;
let groupId = '';
let reopen: MonthReopenService;
let closed: ClosedMonthRepository;
const clock = new FixedClock();
const s: Record<string, { id: string; code: number }> = {};
const input = {
  period: '2026-12',
  dueDate: '2026-12-28',
  fullMonthCodes: [] as number[],
  skipCodes: [] as number[],
};
const confirm = (total: string) => ({ expectedTotal: total, reason: 'Sinov' });

const student = async (name: string, startDate: string, endDate?: string) => {
  const [row] = await db
    .insert(students)
    .values({ fullName: name, searchName: name.toLowerCase(), birthDate: '2012-01-01' })
    .returning({ id: students.id, code: students.code });
  await db.insert(enrollments).values({
    studentId: row!.id,
    groupId,
    startDate,
    ...(endDate ? { endDate, endReason: 'left' as const } : {}),
  });
  s[name] = row!;
};
const bill = async (name: string, period: string) => {
  const studentId = s[name]!.id;
  const [e] = await db.select().from(enrollments).where(eq(enrollments.studentId, studentId));
  const [inv] = await db
    .insert(invoices)
    .values({ studentId, period, dueDate: `${period}-15`, total: 600_000n, status: 'open' })
    .returning();
  const [line] = await db
    .insert(invoiceLines)
    .values({
      invoiceId: inv!.id,
      enrollmentId: e!.id,
      kind: 'tuition',
      amount: 600_000n,
      description: 'x',
    })
    .returning();
  await db.insert(ledgerEntries).values({
    studentId,
    entryType: 'invoice',
    amount: 600_000n,
    refTable: 'invoice_lines',
    refId: line!.id,
  });
};
const pay = async (name: string) => {
  const studentId = s[name]!.id;
  const [p] = await db
    .insert(payments)
    .values({ studentId, amount: 600_000n, method: 'cash' })
    .returning();
  await db.insert(ledgerEntries).values({
    studentId,
    entryType: 'payment',
    amount: -600_000n,
    refTable: 'payments',
    refId: p!.id,
  });
};
const state = async (name: string, period = '2026-12') => {
  const [inv] = await db
    .select()
    .from(invoices)
    .where(sql`${invoices.studentId} = ${s[name]!.id} AND ${invoices.period} = ${period}`);
  return inv ? [inv.status, inv.total, inv.dueDate] : null;
};
const balance = async (name: string) =>
  new BillingRepository(db).calculateStudentLedgerTotal(s[name]!.id);

beforeAll(async () => {
  temp = await createTempDb();
  await seed(temp.url, { withTestDirector: false });
  db = createDb(temp.url, { max: 2 });
  const [c] = await db
    .insert(courses)
    .values({ name: 'Kimyo', defaultMonthlyPrice: 600_000n, lessonDurationMin: 90 })
    .returning();
  const [g] = await db
    .insert(groups)
    .values({
      courseId: c!.id,
      name: 'K-1',
      monthlyPrice: 600_000n,
      maxStudents: 99,
      startDate: '2026-11-01',
      status: 'active',
      gradingConfig: { scale: '0_5', kinds: ['homework'] },
    })
    .returning();
  groupId = g!.id;
  // Oyda 4 dars: 15-dan keyin 2 tasi qoladi → proporsional 300 000.
  await db.insert(lessons).values(
    ['02', '09', '16', '23'].map((d) => ({
      groupId,
      date: `2026-12-${d}`,
      startTime: '10:00',
      endTime: '11:30',
    })),
  );

  for (const n of ['qarzdor', 'tolagan', 'ochiq']) await student(n, '2026-11-01');
  await student('ketgan', '2026-11-01', '2026-12-15');
  await student('arxiv', '2026-11-01');
  await student('istisno', '2026-12-01');
  await bill('qarzdor', '2026-11');
  for (const n of ['qarzdor', 'tolagan', 'ketgan', 'arxiv']) await bill(n, '2026-12');

  const audit = new AuditService(db, clock);
  const balanceRepo = new BillingBalanceRepository();
  const writeOff = new DebtWriteOffService(
    db,
    clock,
    new DebtWriteOffRepository(db, new DiscountsRepository(db)),
    balanceRepo,
    audit,
    new ClosedMonthRepository(db),
  );
  await writeOff.writeOff(
    { throughPeriod: '2026-12', reason: 'Noldan', expectedTotal: '3000000' },
    SYSTEM_ACTOR,
  );
  await bill('ochiq', '2026-12');
  await pay('tolagan');
  await db.update(students).set({ archivedAt: new Date() }).where(eq(students.id, s['arxiv']!.id));
  await student('yangi', '2026-12-15');
  await student('qayta', '2026-12-15');
  input.fullMonthCodes = [s['qayta']!.code];
  input.skipCodes = [s['istisno']!.code];

  clock.at = '2026-12-22T05:00:00.000Z';
  closed = new ClosedMonthRepository(db);
  cliDb = createDb(temp.url, { max: 1 });
  reopen = new MonthReopenService({
    db: cliDb,
    clock,
    repo: new BillingRepository(cliDb),
    balance: balanceRepo,
    closed: new ClosedMonthRepository(cliDb),
    audit,
  });
});
afterAll(async () => {
  await expectMoneyInvariants(db);
  await closeDb(cliDb);
  await closeDb(db);
  await temp.drop();
});

describe('T-525: yopilgan joriy oyni qayta ochish (BR-39, BR-12)', () => {
  it('reja: faqat hozir oʻqiyotganlar; yangi — proporsional, qayta roʻyxatdan oʻtgan — butun oy', async () => {
    const items = await reopen.plan(input);
    expect(items.map((i) => [i.code, i.line.amount])).toEqual([
      [s['qarzdor']!.code, 600_000n],
      [s['tolagan']!.code, 600_000n],
      [s['yangi']!.code, 300_000n],
      [s['qayta']!.code, 600_000n],
    ]);
    expect(reopenTotal(items)).toBe(2_100_000n);
  });

  it('rad etiladi: jami mos emas, oy joriy emas, muddat oʻtgan, notanish kod — hech narsa yozilmaydi', async () => {
    const rejects = (over: object, total: string, code: string) =>
      expect(reopen.apply({ ...input, ...over }, confirm(total), SYSTEM_ACTOR)).rejects.toThrow(
        code,
      );
    await rejects({}, '1', 'REOPEN_CHANGED');
    await rejects({ period: '2026-11' }, '0', 'REOPEN_NOT_CURRENT_MONTH');
    await rejects({ dueDate: '2026-12-21' }, '2100000', 'REOPEN_DUE_DATE_PAST');
    await rejects({ fullMonthCodes: [s['arxiv']!.code] }, '2100000', 'Faol');
    expect(await state('qarzdor')).toEqual(['void', 0n, '2026-12-15']);
    expect(await closed.through()).toBe('2026-12');
  });

  it('BR-39: dekabr tiklanadi, avans dekabrni yopadi, noyabr kechirilganicha qoladi', async () => {
    const r = await reopen.apply(input, confirm('2100000'), SYSTEM_ACTOR);
    expect(r).toEqual({ studentCount: 4, total: 2_100_000n, applied: 600_000n });
    expect(await state('qarzdor')).toEqual(['open', 600_000n, '2026-12-28']);
    expect(await state('qarzdor', '2026-11')).toEqual(['void', 0n, '2026-11-15']);
    expect(await state('tolagan')).toEqual(['paid', 600_000n, '2026-12-28']);
    expect(await state('yangi')).toEqual(['open', 300_000n, '2026-12-28']);
    expect(await state('qayta')).toEqual(['open', 600_000n, '2026-12-28']);
    expect(await state('ochiq')).toEqual(['open', 600_000n, '2026-12-15']);
    expect(await state('istisno')).toBeNull();
    expect(await state('ketgan')).toEqual(['void', 0n, '2026-12-15']);
    expect(await state('arxiv')).toEqual(['void', 0n, '2026-12-15']);
    expect([await balance('qarzdor'), await balance('tolagan')]).toEqual([600_000n, 0n]);
    const logs = await db
      .select()
      .from(auditLogs)
      .where(eq(auditLogs.action, 'billing.month.rebill'));
    expect(logs).toHaveLength(4);
  });

  it('yopiq oy — endi noyabr; ikkinchi marta ishga tushirish yozmaydi', async () => {
    expect(await closed.through()).toBe('2026-11');
    expect(await closed.isClosed('2026-12')).toBe(false);
    await expect(reopen.apply(input, confirm('0'), SYSTEM_ACTOR)).rejects.toThrow(
      'REOPEN_MONTH_NOT_CLOSED',
    );
    expect(await balance('qarzdor')).toBe(600_000n);
  });
});

import { type Database, roles, userRoles, users } from '@lg/db';
import { type Clock, tashkentInstant } from '@lg/domain';
import type { INestApplicationContext } from '@nestjs/common';
import { and, eq } from 'drizzle-orm';
import { CLOCK_TOKEN } from '../common/clock/clock.tokens.js';
import type { RequestUser } from '../modules/auth/index.js';
import {
  BillingGeneratorService,
  BillingService,
  PaymentsService,
} from '../modules/billing/index.js';
import { ClosedMonthRepository } from '../modules/billing/closed-month.repository.js';
import { GroupsService } from '../modules/org/index.js';
import { demoPaidMonths } from './demo-data.js';
import { demoStudentIds, seedStructure } from './demo-structure.js';

const ALLOWED_ENVS = ['staging', 'development'];

/** Prod'da hech qachon: faqat `NODE_ENV=staging|development` (yashirin standart yoʻq). */
export function assertDemoAllowed(nodeEnv: string | undefined): void {
  if (!nodeEnv || !ALLOWED_ENVS.includes(nodeEnv))
    throw new Error(`demo:seed faqat staging/development muhitida (NODE_ENV=${nodeEnv ?? 'yoʻq'})`);
}

export interface DemoSeedResult {
  created: boolean;
  students: number;
  payments: number;
}

/** Bajaruvchi — faol Director (audit va toʻlovni qabul qilgan xodim sifatida). */
async function director(db: Database): Promise<RequestUser> {
  const [row] = await db
    .select({ id: users.id, pv: users.permissionsVersion })
    .from(users)
    .innerJoin(userRoles, eq(userRoles.userId, users.id))
    .innerJoin(roles, eq(roles.id, userRoles.roleId))
    .where(and(eq(roles.code, 'director'), eq(users.status, 'active'), eq(users.isOwner, false)))
    .limit(1);
  if (!row) throw new Error('Faol Direktor yoʻq — avval: director:create');
  return { id: row.id, role: 'director', sessionId: null, pv: row.pv };
}

const prevPeriod = (period: string): string => {
  const [y, m] = period.split('-').map(Number) as [number, number];
  return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, '0')}`;
};

/**
 * R-02c: staging uchun namunaviy maʼlumot — 3 guruh, 40 oʻquvchi, oʻtgan oy boshidan darslar,
 * davomat, hisoblar va toʻlovlar. Pul faqat haqiqiy servislar orqali (hisob generatori, toʻlov
 * servisi): ledger va taqsimot qoidalari buzilmaydi. Idempotent — qayta ishga tushirish xavfsiz
 * (tuzilma bir marta; hisob va toʻlov — kalit bilan).
 */
export async function seedDemo(
  app: INestApplicationContext,
  db: Database,
): Promise<DemoSeedResult> {
  const clock = app.get<Clock>(CLOCK_TOKEN);
  const today = clock.today();
  const period = today.slice(0, 7);
  const actor = await director(db);
  const ctx = {
    actorId: actor.id,
    actorRole: actor.role,
    ip: null,
    userAgent: 'cli demo:seed',
    requestId: null,
  };
  const created = await seedStructure({
    db,
    groupsService: app.get(GroupsService),
    ctx,
    start: `${prevPeriod(period)}-01`,
    today,
  });

  const generator = app.get(BillingGeneratorService);
  const billing = app.get(BillingService);
  const payments = app.get(PaymentsService);
  const closed = app.get(ClosedMonthRepository);
  const periods: string[] = [];
  for (const p of [prevPeriod(period), period]) if (!(await closed.isClosed(p))) periods.push(p);

  const ids = await demoStudentIds(db);
  let paid = 0;
  for (const [i, studentId] of ids.entries()) {
    for (const [n, p] of periods.entries()) {
      await generator.generateForStudent(studentId, p, today);
      if (n >= demoPaidMonths(i)) continue;
      const invoice = (await billing.getInvoices(actor, { studentId, limit: 100 })).find(
        (x) => x.period === p,
      );
      if (!invoice || BigInt(invoice.total) <= 0n) continue;
      await payments.createPayment(ctx, actor, {
        studentId,
        amount: invoice.total,
        method: i % 3 === 0 ? 'card' : 'cash',
        idempotencyKey: `demo-seed:${studentId}:${p}`,
        // Oʻtgan oy toʻlovi oʻsha oyda (statistikada ikki oy koʻrinsin); joriy oyniki — hozir.
        ...(p < period ? { paidAt: tashkentInstant(`${p}-10`, '12:00').toISOString() } : {}),
      });
      paid += 1;
    }
  }
  return { created, students: ids.length, payments: paid };
}

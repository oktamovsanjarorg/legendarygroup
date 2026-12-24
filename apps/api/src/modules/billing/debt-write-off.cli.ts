import { parseArgs } from 'node:util';
import { PeriodSchema } from '@lg/contracts';
import {
  closeDb,
  createDb,
  type Database,
  requireDatabaseUrl,
  roles,
  userRoles,
  users,
} from '@lg/db';
import { formatMoney } from '@lg/i18n';
import { SystemClock } from '@lg/domain';
import { and, eq } from 'drizzle-orm';
import { AuditService } from '../../common/audit/audit.service.js';
import { AppException } from '../../common/errors/app.exception.js';
import { BillingBalanceRepository } from './billing-balance.repository.js';
import { ClosedMonthRepository } from './closed-month.repository.js';
import { DebtWriteOffRepository } from './debt-write-off.repository.js';
import { DebtWriteOffService } from './debt-write-off.service.js';
import { DiscountsRepository } from './discounts.repository.js';

export const WRITE_OFF_HELP = `  node dist/cli.js billing:write-off --through 2026-12                 (koʻrib chiqish, yozmaydi)
  node dist/cli.js billing:write-off --through 2026-12 --expected 74100000 --reason "…"  (BR-39)`;

/** Audit bajaruvchisi — faol Director (amal uning qarori bilan, CLI — faqat vosita). */
export async function directorId(db: Database): Promise<string> {
  const [row] = await db
    .select({ id: users.id })
    .from(users)
    .innerJoin(userRoles, eq(userRoles.userId, users.id))
    .innerJoin(roles, eq(roles.id, userRoles.roleId))
    .where(and(eq(roles.code, 'director'), eq(users.status, 'active'), eq(users.isOwner, false)))
    .limit(1);
  if (!row) throw new Error("Faol Direktor yo'q — audit bajaruvchisiz yozilmaydi");
  return row.id;
}

function serviceFor(db: Database): DebtWriteOffService {
  const clock = new SystemClock();
  const repo = new DebtWriteOffRepository(db, new DiscountsRepository(db));
  return new DebtWriteOffService(
    db,
    clock,
    repo,
    new BillingBalanceRepository(),
    new AuditService(db, clock),
    new ClosedMonthRepository(db),
  );
}

/**
 * BR-39 (T-193): `billing:write-off` — Mini App MS-36 bilan bir xil servis. `--expected`siz —
 * faqat ko'rib chiqish; `--expected` (ko'rilgan jami) va `--reason` bilan — yozadi. O'rtada
 * to'lov kelsa jami mos kelmaydi va hech narsa yozilmaydi (`WRITE_OFF_CHANGED`).
 */
export async function debtWriteOffCli(args: string[]): Promise<void> {
  const { values } = parseArgs({
    args,
    options: {
      through: { type: 'string' },
      expected: { type: 'string' },
      reason: { type: 'string' },
    },
  });
  const through = PeriodSchema.safeParse(values.through);
  if (!through.success) throw new Error(`--through YYYY-MM majburiy\n${WRITE_OFF_HELP}`);
  const db = createDb(requireDatabaseUrl(), { max: 1, appName: 'lg-cli' });
  try {
    const svc = serviceFor(db);
    const p = await svc.preview(through.data);
    console.info(
      `${through.data} gacha: ${p.studentCount} oʻquvchi, ${formatMoney(BigInt(p.total))}`,
    );
    for (const x of p.periods)
      console.info(`  ${x.period}: ${x.studentCount} oʻquvchi, ${formatMoney(BigInt(x.amount))}`);
    if (values.expected === undefined) {
      console.info(`Yozish uchun: --expected ${p.total} --reason "…"`);
      return;
    }
    const reason = values.reason?.trim() ?? '';
    if (reason.length < 3) throw new Error('--reason kamida 3 belgi');
    const ctx = {
      actorId: await directorId(db),
      actorRole: 'director' as const,
      ip: null,
      userAgent: 'lg-cli',
      requestId: `cli-write-off-${through.data}`,
    };
    const r = await svc
      .writeOff({ throughPeriod: through.data, reason, expectedTotal: values.expected }, ctx)
      .catch((e: unknown) => {
        // Xato kodi (WRITE_OFF_CHANGED va h.k.) — "App Exception" emas, nima bo'lganini aytadi.
        throw e instanceof AppException ? new Error(e.code) : e;
      });
    console.info(
      `Hisobdan chiqarildi: ${r.studentCount} oʻquvchi, ${formatMoney(BigInt(r.total))}`,
    );
  } finally {
    await closeDb(db);
  }
}

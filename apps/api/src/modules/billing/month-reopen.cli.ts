import { parseArgs } from 'node:util';
import { PeriodSchema } from '@lg/contracts';
import { closeDb, createDb, type Database, requireDatabaseUrl } from '@lg/db';
import { SystemClock } from '@lg/domain';
import { formatMoney } from '@lg/i18n';
import { AuditService } from '../../common/audit/audit.service.js';
import { BillingBalanceRepository } from './billing-balance.repository.js';
import { BillingRepository } from './billing.repository.js';
import { ClosedMonthRepository } from './closed-month.repository.js';
import { directorId } from './debt-write-off.cli.js';
import { MonthReopenService, reopenTotal } from './month-reopen.service.js';

export const REOPEN_HELP = `  node dist/cli.js billing:reopen-month --period 2026-12 --due 2026-12-28 [--full 10117,10118] [--skip 10003]   (koʻrib chiqish)
  node dist/cli.js billing:reopen-month … --expected 43028000 --reason "…"                      (T-525, yozadi)`;

const DATE = /^\d{4}-\d{2}-\d{2}$/;

function codeList(value: string | undefined): number[] {
  const codes = (value ?? '').split(',').filter(Boolean).map(Number);
  if (codes.some((c) => !Number.isInteger(c))) throw new Error('Kodlar: 10116,10117');
  return codes;
}

function parse(args: string[]) {
  const { values } = parseArgs({
    args,
    options: {
      period: { type: 'string' },
      due: { type: 'string' },
      full: { type: 'string' },
      skip: { type: 'string' },
      expected: { type: 'string' },
      reason: { type: 'string' },
    },
  });
  const period = PeriodSchema.safeParse(values.period);
  if (!period.success || !values.due || !DATE.test(values.due))
    throw new Error(`--period YYYY-MM va --due YYYY-MM-DD majburiy\n${REOPEN_HELP}`);
  const fullMonthCodes = codeList(values.full);
  const skipCodes = codeList(values.skip);
  const reason = values.reason?.trim() ?? '';
  if (values.expected !== undefined && reason.length < 3)
    throw new Error('--reason kamida 3 belgi');
  return {
    input: { period: period.data, dueDate: values.due, fullMonthCodes, skipCodes },
    expected: values.expected,
    reason,
  };
}

function serviceFor(db: Database): MonthReopenService {
  const clock = new SystemClock();
  return new MonthReopenService({
    db,
    clock,
    repo: new BillingRepository(db),
    balance: new BillingBalanceRepository(),
    closed: new ClosedMonthRepository(db),
    audit: new AuditService(db, clock),
  });
}

/** `--expected`siz — faqat ro'yxat (kod va summa, ism yo'q); ko'rilgan jami bilan — yozadi. */
export async function monthReopenCli(args: string[]): Promise<void> {
  const { input, expected, reason } = parse(args);
  const db = createDb(requireDatabaseUrl(), { max: 1, appName: 'lg-cli' });
  try {
    const service = serviceFor(db);
    if (expected === undefined) {
      const items = await service.plan(input);
      for (const i of items) console.info(`  ${i.code}: ${formatMoney(i.line.amount)}`);
      const total = reopenTotal(items);
      console.info(`${input.period}: ${items.length} qator, ${formatMoney(total)}`);
      console.info(`Yozish uchun: --expected ${total} --reason "…"`);
      return;
    }
    const ctx = {
      actorId: await directorId(db),
      actorRole: 'director' as const,
      ip: null,
      userAgent: 'lg-cli',
      requestId: `cli-reopen-${input.period}`,
    };
    const r = await service.apply(input, { expectedTotal: expected, reason }, ctx);
    console.info(
      `Qayta yozildi: ${r.studentCount} oʻquvchi, ${formatMoney(r.total)}; avansdan yopildi: ${formatMoney(r.applied)}`,
    );
  } finally {
    await closeDb(db);
  }
}

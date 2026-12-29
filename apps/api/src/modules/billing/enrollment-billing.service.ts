import { Inject, Injectable, type OnModuleInit } from '@nestjs/common';
import type { Transaction } from '@lg/db';
import { applyDiscounts, calculateMidMonthEnrollmentPrice, type Clock } from '@lg/domain';
import { CLOCK_TOKEN } from '../../common/clock/clock.tokens.js';
import { EventHandlers } from '../outbox/index.js';
import { SettingsService } from '../settings/index.js';
import { BillingBalanceRepository } from './billing-balance.repository.js';
import { BillingGeneratorService, ledgerFor } from './billing-generator.service.js';
import { BillingRepository } from './billing.repository.js';
import { ClosedMonthRepository } from './closed-month.repository.js';
import { DateRebillService } from './date-rebill.service.js';
import type { ActiveEnrollmentInfo } from './billing.types.js';
import { billedChains, openEnrollmentIds } from './group-billing.repository.js';
import type { PreparedLine } from './month-adjustments.js';

/** Birinchi oy hisobini yozadigan outbox iste'molchisi (`billingPending` ham shu bo'yicha). */
export const FIRST_MONTH_CONSUMER = 'billing.first-month';

const monthEndOf = (period: string): string => {
  const [y, m] = period.split('-').map(Number) as [number, number];
  return `${period}-${String(new Date(Date.UTC(y, m, 0)).getUTCDate()).padStart(2, '0')}`;
};

/** Shu oyda hisob yoziladigan a'zolik (to'xtatilgan guruh — yo'q, Q-102). */
const billable = (e: ActiveEnrollmentInfo, monthStart: string, monthEnd: string) =>
  e.groupStatus !== 'paused' &&
  e.startDate <= monthEnd &&
  (e.endDate === null || e.endDate >= monthStart);

/** Narx (chegirma bilan) × qolgan kunlar / oy kunlari, 1 000 ga pastga (BR-3 yaxlitlashi). */
function prorateFrom(
  line: PreparedLine,
  e: ActiveEnrollmentInfo,
  from: string,
  monthEnd: string,
): PreparedLine {
  const days = Number(monthEnd.slice(8));
  const left = days - Number(from.slice(8)) + 1;
  const full = calculateMidMonthEnrollmentPrice(e.monthlyPrice, left, days);
  const percent = e.discountPercent ?? 0;
  const amount = percent > 0 ? applyDiscounts(full, [{ type: 'percent', percent }]).netPrice : full;
  return { ...line, amount };
}

/**
 * Q-95: guruhga yozilganda joriy oy qatori darhol (BR-3 — kelgan sana bo'yicha, BR-6 — har guruh
 * alohida qator). Ilgari faqat 1-sanadagi generator yozardi — oy o'rtasida kelganning birinchi oyi
 * hisobsiz qolardi. Idempotent: qator bor bo'lsa — o'tkaziladi.
 */
@Injectable()
export class EnrollmentBillingService implements OnModuleInit {
  constructor(
    @Inject(CLOCK_TOKEN) private readonly clock: Clock,
    @Inject(EventHandlers) private readonly events: EventHandlers,
    @Inject(BillingRepository) private readonly repo: BillingRepository,
    @Inject(BillingBalanceRepository) private readonly balance: BillingBalanceRepository,
    @Inject(BillingGeneratorService) private readonly generator: BillingGeneratorService,
    @Inject(SettingsService) private readonly settings: SettingsService,
    @Inject(ClosedMonthRepository) private readonly closed: ClosedMonthRepository,
    @Inject(DateRebillService) private readonly dates: DateRebillService,
  ) {}

  onModuleInit(): void {
    this.events.on('EnrollmentCreated', FIRST_MONTH_CONSUMER, (e, tx) =>
      this.billFirstMonth(tx, e.payload.enrollmentId),
    );
    // Q-102: to'xtatilgan guruh davom etdi — joriy oyda hisobi yo'q a'zolarga qolgan kunlar uchun.
    this.events.on('GroupResumed', 'billing.group-resumed', async (e, tx) => {
      for (const id of await openEnrollmentIds(tx, e.payload.groupId, e.payload.date))
        await this.billFirstMonth(tx, id, e.payload.date);
    });
  }

  /**
   * T-145 sozlash: kelgan sana tuzatilgandan keyin joriy oy qatorini qayta hisoblash (to'lov
   * hali yo'q — chaqiruvchi tekshiradi). Qator yo'q bo'lsa — yoziladi. T-542: bekor qilingan dars
   * krediti saqlanadi, chiqib ketganining 0 qilingan oyi (BR-4) qaytmaydi; sanasi tegilmagan
   * qator (`moved` emas) faqat keyin berilgan chegirma bilan yangilanadi — davom ettirilgan
   * guruhning qisman oyi (Q-102) to'liq bo'lib ketmasin.
   */
  async rebill(tx: Transaction, enrollmentId: string, moved: boolean): Promise<void> {
    const period = this.clock.today().slice(0, 7);
    if (await this.closed.isClosed(period, tx)) return; // BR-39: yopiq oy
    const e = await this.repo.findEnrollmentInfo(tx, enrollmentId);
    const [start, end] = [`${period}-01`, monthEndOf(period)];
    if (!e || (e.endDate !== null && e.endDate < start)) return;
    if (!moved && !e.discountPercent) return this.billFirstMonth(tx, enrollmentId);
    const line = await this.generator.calculateEnrollmentLine(e, start, end, period);
    const price = { gross: line.amount, description: line.description };
    if (!(await this.dates.reprice(tx, e, period, price)))
      await this.billFirstMonth(tx, enrollmentId);
  }

  /** Davom ettirilgan guruh: qolgan kunlar ulushi va to'xtatishdan oldingi kredit (BR-5). */
  private async resumed(
    tx: Transaction,
    base: PreparedLine,
    e: ActiveEnrollmentInfo,
    m: { from: string; monthEnd: string; period: string },
  ): Promise<PreparedLine> {
    const line = m.from > e.startDate ? prorateFrom(base, e, m.from, m.monthEnd) : base;
    const [adjusted] = await this.generator.adjusted(e.studentId, m.period, [line], {
      scope: 'own',
      tx,
    });
    return adjusted ?? line;
  }

  /** `from` — davom ettirilgan kun: oyning qolgan kunlariga mutanosib (oyda to'liq jadval yo'q). */
  async billFirstMonth(tx: Transaction, enrollmentId: string, from?: string): Promise<void> {
    const period = this.clock.today().slice(0, 7);
    const monthStart = `${period}-01`;
    const monthEnd = monthEndOf(period);
    if (await this.closed.isClosed(period, tx)) return; // BR-39: birinchi hisob — keyingi oy
    const e = await this.repo.findEnrollmentInfo(tx, enrollmentId);
    // Kelajak oydan boshlanadi — o'sha oyning 1-sanasidagi generator yozadi.
    if (!e || !billable(e, monthStart, monthEnd)) return;
    await this.balance.lockStudent(tx, e.studentId);
    const base = await this.generator.calculateEnrollmentLine(e, monthStart, monthEnd, period);
    const line = from ? await this.resumed(tx, base, e, { from, monthEnd, period }) : base;
    if (line.amount <= 0n) return;
    let invoice = await this.repo.findInvoiceByStudentAndPeriod(tx, e.studentId, period);
    // BR-4, Q-103 (T-531): ko'chgan oy boshqa guruhda yozilgan bo'lsa — ikkinchi marta yozilmaydi.
    const billed = await billedChains(tx, period, e.studentId);
    if (billed.some((b) => b.enrollmentId === enrollmentId)) return;
    if (invoice) await this.repo.addToInvoiceTotal(tx, invoice.id, line.amount);
    else {
      const due = await this.settings.dueDateOf(period);
      invoice = await this.repo.insertInvoice(tx, {
        studentId: e.studentId,
        period,
        dueDate: due < this.clock.today() ? this.clock.today() : due,
        total: line.amount,
        status: 'open',
      });
    }
    const inserted = await this.repo.insertInvoiceLines(tx, [
      {
        invoiceId: invoice.id,
        enrollmentId,
        kind: line.kind,
        amount: line.amount,
        description: line.description,
      },
    ]);
    await this.repo.insertLedgerEntries(
      tx,
      ledgerFor(e.studentId, [line], inserted, this.clock.now()),
    );
    await this.balance.applyAdvance(tx, e.studentId);
    await this.balance.refreshInvoiceStatuses(tx, e.studentId);
  }
}

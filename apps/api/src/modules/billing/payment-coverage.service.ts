import { Inject, Injectable } from '@nestjs/common';
import type { PaidMonthsDto, PaymentPreview } from '@lg/contracts';
import type { Transaction } from '@lg/db';
import {
  addDaysYmd,
  addMonthsClamped,
  advanceMonths,
  type Clock,
  coverageMonths,
  type CoverageRange,
  coverageRange,
  coverageStart,
  paidMonths,
  prepaidMonths,
} from '@lg/domain';
import { CLOCK_TOKEN } from '../../common/clock/clock.tokens.js';
import { CoverageAccountRepository } from './coverage-account.repository.js';

/** Oldindan to'lash uchun ko'rsatiladigan oylar (qarz oylaridan tashqari). */
const MONTHS_AHEAD = 12;

/**
 * T-195/T-529 (BR-40): to'lov qaysi muddat uchun. Manba — hisobning o'zi: pul BR-12 bo'yicha qaysi
 * oyni yopsa, chekda shu yoziladi. Xodim oyni tanlaydi (summa shundan chiqadi), sana yozmaydi —
 * chek va hisob ajralib qolmaydi. Pul taqsimotiga ta'sir qilmaydi.
 */
@Injectable()
export class PaymentCoverageService {
  constructor(
    @Inject(CoverageAccountRepository) private readonly accounts: CoverageAccountRepository,
    @Inject(CLOCK_TOKEN) private readonly clock: Clock,
  ) {}

  /** To'lov yozilishidan oldin, o'quvchi qulfi ichida chaqiriladi. */
  async suggest(studentId: string, amount: bigint, tx: Transaction): Promise<CoverageRange> {
    return coverageRange(await this.accounts.account(studentId, tx), amount);
  }

  /** Qaysi kungacha toʻlangan; birorta toʻlovi yoʻq — `null`. */
  async paidUntil(studentId: string): Promise<string | null> {
    if (!(await this.accounts.hasPayment(studentId))) return null;
    return addDaysYmd(coverageStart(await this.accounts.account(studentId)), -1);
  }

  async preview(studentId: string, amount: bigint): Promise<PaymentPreview['coverage']> {
    const account = await this.accounts.account(studentId);
    const range = coverageRange(account, amount);
    const paid = await this.accounts.hasPayment(studentId);
    return {
      ...range,
      paidUntil: paid ? addDaysYmd(range.from, -1) : null,
      monthlyPrice: (account.future[0]?.price ?? 0n).toString(),
      months: coverageMonths(account, MONTHS_AHEAD).map((m) => ({
        ...m,
        left: m.left.toString(),
        toClose: m.toClose.toString(),
      })),
    };
  }

  /** «Dekabr to'langan» — ota-ona ekrani va o'quvchi kartochkasi uchun. */
  async paidMonths(studentId: string): Promise<PaidMonthsDto | null> {
    const current = this.clock.today().slice(0, 7);
    const previous = addMonthsClamped(`${current}-01`, -1).slice(0, 7);
    const [account, currentBill, previousBill] = await Promise.all([
      this.accounts.account(studentId),
      this.accounts.monthBill(studentId, current),
      this.accounts.monthBill(studentId, previous),
    ]);
    const prepaidRun = prepaidMonths(account);
    const r = paidMonths({ current, currentBill, previousBill, prepaid: prepaidRun });
    if (!r) return null;
    const { prepaid, ...rest } = r;
    const ref =
      prepaid > 0
        ? await this.accounts.lastAdvancePayment(studentId)
        : await this.accounts.lastPaymentOf(studentId, r.from);
    return {
      ...rest,
      billed: r.billed.toString(),
      paid: r.paid.toString(),
      paymentId: ref?.paymentId ?? null,
      receiptNumber: ref?.receiptNumber ?? null,
    };
  }

  /** Chekdagi oylar: pul yopgan oylar va avansi boradigan keyingi oylar. */
  async paymentPeriods(payment: { id: string; studentId: string }): Promise<string[]> {
    const closed = await this.accounts.paymentPeriods(payment.id);
    const share = await this.accounts.advanceShare(payment.studentId, payment.id);
    if (!share) return closed;
    const account = await this.accounts.account(payment.studentId);
    return [...closed, ...advanceMonths(account, share.before, share.amount)];
  }
}

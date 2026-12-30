import { Inject, Injectable } from '@nestjs/common';
import { botMessages, formatMoney, formatYmd } from '@lg/i18n';
import {
  type Database,
  guardians,
  paymentSubmissions,
  studentGuardians,
  students,
  users,
} from '@lg/db';
import type { Clock } from '@lg/domain';
import { and, eq, isNotNull } from 'drizzle-orm';
import { CLOCK_TOKEN } from '../../common/clock/clock.tokens.js';
import { DB_TOKEN } from '../../common/db/db.tokens.js';
import {
  NotificationDeliveryService,
  NotificationsRepository,
  NotificationsService,
} from '../notifications/index.js';
import { TelegramOutbox } from '../telegram/index.js';

export interface PaymentReceiptNotice {
  paymentId: string;
  studentId: string;
  amount: bigint;
  receiptNumber: string;
  /** QR tekshiruv sahifasi (PII'siz, W-34). */
  verifyUrl: string;
  /** BR-40: qaysi muddat uchun (bo'lmasa — qator yo'q). */
  cover?: { from: string | null; until: string | null };
}

export interface CancelledPayment {
  paymentId: string;
  studentId: string;
  amount: bigint;
  receiptNumber: string;
  submissionId: string | null;
}

/** Bekor xabari shuncha kutadi: shu orada toʻgʻrisi kiritilsa — ikkovi bitta xabarga aylanadi. */
export const CANCEL_NOTICE_DELAY_MS = 10 * 60_000;

interface Recipient {
  userId: string;
}

interface ReceiptMessage {
  paymentId: string;
  studentId: string;
  amount: bigint;
  receiptNumber: string;
  /** Odatdagi matn; toʻgʻrilash boʻlsa — `corrected` matni yuboriladi. */
  text: string;
  extra: string;
  link?: { text: string; url: string };
}

const m = botMessages.paymentReceipt;
const money = (v: bigint) => formatMoney(v, { withCurrency: true });

const coverLine = (c: PaymentReceiptNotice['cover']) =>
  c?.from && c.until
    ? m.coverage.replace('{from}', formatYmd(c.from)).replace('{until}', formatYmd(c.until))
    : '';

const fill = (text: string, student: string, amount: bigint, number: string) =>
  text
    .replace('{student}', () => student)
    .replace('{amount}', money(amount))
    .replace('{number}', number);

const keyOf = (paymentId: string, userId: string) => `payment-receipt:${paymentId}:${userId}`;

/**
 * FR-PAY-2 / BR-16: toʻlov cheki va uning bekor qilinishi botda. Har xabar bildirishnoma boʻlib
 * yoziladi — bekor qilinganda «qabul qilindi»ni aynan kim olgani shundan bilinadi.
 */
@Injectable()
export class PaymentReceiptsService {
  constructor(
    @Inject(DB_TOKEN) private readonly db: Database,
    @Inject(NotificationsService) private readonly notifications: NotificationsService,
    @Inject(NotificationsRepository) private readonly repo: NotificationsRepository,
    @Inject(NotificationDeliveryService) private readonly delivery: NotificationDeliveryService,
    @Inject(TelegramOutbox) private readonly outbox: TelegramOutbox,
    @Inject(CLOCK_TOKEN) private readonly clock: Clock,
  ) {}

  /**
   * Chek ulangan (`notify` yoqilgan, botda) ota-onalarga; bittasi ham boʻlmasa — oʻquvchining
   * oʻziga. Eslatmalar oʻquvchiga bormaydi — bu faqat chek. Kalit toʻlov + odam: takror yoʻq.
   */
  async sendReceipt(n: PaymentReceiptNotice): Promise<{ guardians: number; student: boolean }> {
    const parents = await this.linkedGuardians(n.studentId);
    const self = parents.length === 0 ? await this.linkedStudent(n.studentId) : null;
    const name = await this.studentName(n.studentId);
    const extra = coverLine(n.cover);
    const message: ReceiptMessage = {
      ...n,
      text: fill(m.text, name, n.amount, n.receiptNumber) + extra,
      extra,
      link: { text: m.verify, url: n.verifyUrl },
    };
    for (const to of self ? [self] : parents) await this.deliver(to, name, message);
    return { guardians: parents.length, student: self !== null };
  }

  /** BR-13: oʻtkazma cheki tasdiqlandi — chekni yuborgan ota-onaga. */
  async sendConfirmed(
    n: Omit<PaymentReceiptNotice, 'verifyUrl' | 'cover'> & { guardianId: string; text: string },
  ): Promise<void> {
    const [to] = await this.db
      .select({ userId: users.id })
      .from(guardians)
      .innerJoin(users, eq(users.id, guardians.userId))
      .where(and(eq(guardians.id, n.guardianId), isNotNull(users.telegramId)));
    if (to) await this.deliver(to, await this.studentName(n.studentId), { ...n, extra: '' });
  }

  /**
   * Toʻlov bekor qilindi: xabari hali ketmagan boʻlsa — u ham, bekor xabari ham ketmaydi;
   * «qabul qilindi»ni olganga uzr xabari (`CANCEL_NOTICE_DELAY_MS` dan keyin).
   */
  async sendCancelled(p: CancelledPayment): Promise<void> {
    const got = new Set<string>();
    const rows = await this.repo.findByPrefix(`payment-receipt:${p.paymentId}:`);
    for (const row of rows) if (!(await this.delivery.withdraw(row))) got.add(row.userId);
    if (rows.length === 0) for (const id of await this.earlierRecipients(p)) got.add(id);
    if (got.size === 0) return;
    const name = await this.studentName(p.studentId);
    const sendAt = new Date(this.clock.now().getTime() + CANCEL_NOTICE_DELAY_MS).toISOString();
    for (const userId of got)
      await this.notifications.notify({
        userId,
        type: 'billing_payment_confirmed',
        audience: 'staff',
        dedupeKey: `payment-cancel:${p.paymentId}:${userId}`,
        payload: {
          kind: 'cancelled',
          studentId: p.studentId,
          amount: p.amount.toString(),
          receiptNumber: p.receiptNumber,
          text: fill(m.cancelled, name, p.amount, p.receiptNumber),
          plain: true,
          night: 'silent',
          sendAt,
        },
      });
  }

  private async deliver(to: Recipient, student: string, n: ReceiptMessage): Promise<void> {
    const replaced = await this.takeBackCancellations(to.userId, n.studentId);
    const text = replaced
      ? fill(m.corrected, student, n.amount, n.receiptNumber) + n.extra + replaced
      : n.text;
    // Markaz sozlamasi (T-568) chaqiruvchida tekshirilgan — `staff`: bu yerda qayta emas.
    await this.notifications.notify({
      userId: to.userId,
      type: 'billing_payment_confirmed',
      audience: 'staff',
      dedupeKey: keyOf(n.paymentId, to.userId),
      payload: {
        studentId: n.studentId,
        text,
        plain: true,
        night: 'silent',
        ...(n.link ? { urlButton: n.link } : {}),
      },
    });
  }

  /** Hali ketmagan uzr xabarlarini qaytarib oladi; oʻrniga chekka qoʻshiladigan qator(lar). */
  private async takeBackCancellations(userId: string, studentId: string): Promise<string> {
    let lines = '';
    for (const row of await this.repo.findPendingCancellations(userId, studentId)) {
      if (!(await this.delivery.withdraw(row))) continue;
      lines += m.replaced
        .replace('{number}', String(row.payload.receiptNumber))
        .replace('{amount}', money(BigInt(String(row.payload.amount))));
    }
    return lines;
  }

  /**
   * Yozuvsiz (avvalgi versiyada ketgan) cheklar: navbatda tugagan vazifa 7 kun saqlanadi —
   * shundan kim olgani bilinadi; hali ketmagani navbatdan olinadi.
   */
  private async earlierRecipients(p: CancelledPayment): Promise<string[]> {
    const rows = await this.db
      .select({ userId: users.id, guardianId: guardians.id })
      .from(studentGuardians)
      .innerJoin(guardians, eq(guardians.id, studentGuardians.guardianId))
      .innerJoin(users, eq(users.id, guardians.userId))
      .where(and(eq(studentGuardians.studentId, p.studentId), isNotNull(users.telegramId)));
    const got: string[] = [];
    for (const r of rows) {
      const own = await this.outbox.cancel(`payment-receipt:${p.paymentId}:${r.guardianId}`);
      if (own === 'sent') got.push(r.userId);
    }
    const sub = p.submissionId && (await this.submitterOf(p.submissionId));
    if (sub && (await this.outbox.cancel(`sub:confirmed:${p.submissionId}`)) === 'sent')
      got.push(sub);
    return got;
  }

  private async submitterOf(submissionId: string): Promise<string | null> {
    const [row] = await this.db
      .select({ userId: guardians.userId })
      .from(paymentSubmissions)
      .innerJoin(guardians, eq(guardians.id, paymentSubmissions.guardianId))
      .where(eq(paymentSubmissions.id, submissionId));
    return row?.userId ?? null;
  }

  private async studentName(studentId: string): Promise<string> {
    const [row] = await this.db
      .select({ name: students.fullName })
      .from(students)
      .where(eq(students.id, studentId));
    return row?.name ?? '';
  }

  private linkedGuardians(studentId: string): Promise<Recipient[]> {
    return this.db
      .select({ userId: users.id })
      .from(studentGuardians)
      .innerJoin(guardians, eq(guardians.id, studentGuardians.guardianId))
      .innerJoin(users, eq(users.id, guardians.userId))
      .where(
        and(
          eq(studentGuardians.studentId, studentId),
          eq(studentGuardians.notify, true),
          isNotNull(users.telegramId),
        ),
      );
  }

  private async linkedStudent(studentId: string): Promise<Recipient | null> {
    const [row] = await this.db
      .select({ userId: users.id })
      .from(students)
      .innerJoin(users, eq(users.id, students.userId))
      .where(and(eq(students.id, studentId), isNotNull(users.telegramId)));
    return row ?? null;
  }
}

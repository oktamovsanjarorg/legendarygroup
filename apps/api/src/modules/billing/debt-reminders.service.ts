import { HttpStatus, Inject, Injectable, Logger } from '@nestjs/common';
import { DEFAULT_BRANCH_ID, type SendReminderResponse } from '@lg/contracts';
import { CALL_AFTER_DAYS, type Clock, splitReminder, tashkentDayRange } from '@lg/domain';
import { formatDate, formatMoney } from '@lg/i18n';
import { CLOCK_TOKEN } from '../../common/clock/clock.tokens.js';
import { AppException } from '../../common/errors/app.exception.js';
import type { RequestUser } from '../auth/index.js';
import { NotificationsService } from '../notifications/index.js';
import { StudentScopeService } from '../students/index.js';
import { DebtCallsService } from './debt-calls.service.js';
import {
  type DebtorGuardian,
  DebtorsRepository,
  type RawDebtorStudent,
} from './debtors.repository.js';
import { diffInDays } from './debtors.service.js';

type OpenInvoice = Awaited<ReturnType<DebtorsRepository['findAllOpenInvoicesWithDetails']>>[number];
interface DueReminder {
  invoice: OpenInvoice;
  type: string;
}

/**
 * Qarz eslatmalari (BR-21, Q-100): o'quvchi bo'yicha kuniga bitta xabar, faqat yetib boradigan
 * ota-onaga. Yuborilmagan xabar `payment_reminders`ga yozilmaydi.
 */
/** BR-21: Telegram ulangan, «Xabar oladi» yoqilgan va botni bloklamagan ota-ona (T-191, T-530). */
export const remindable = (g: DebtorGuardian): boolean => g.linked && g.notify && !g.blocked;

const dayOf = (ymd: string) => formatDate(new Date(`${ymd}T00:00:00+05:00`), { withYear: false });

/**
 * Eslatma matniga kiradiganlar — qoʻlda, koʻrib chiqishda va avtomatikda bir xil.
 * `debt` — ochiq hisobsiz qarz uchun zaxira.
 */
const reminderPayload = (
  s: { id: string; fullName: string; debt: bigint },
  open: readonly { dueDate: string; outstanding: bigint }[],
  today: string,
) => {
  const { overdue, next } = splitReminder(open, today);
  return {
    studentId: s.id,
    studentName: s.fullName,
    amount: formatMoney(s.debt),
    ...(overdue
      ? { overdueAmount: formatMoney(overdue.amount), overdueDate: dayOf(overdue.dueDate) }
      : {}),
    ...(next ? { nextAmount: formatMoney(next.amount), nextDate: dayOf(next.dueDate) } : {}),
  };
};

@Injectable()
export class DebtRemindersService {
  private readonly logger = new Logger(DebtRemindersService.name);

  constructor(
    @Inject(DebtorsRepository) private readonly repo: DebtorsRepository,
    @Inject(StudentScopeService) private readonly studentScope: StudentScopeService,
    @Inject(CLOCK_TOKEN) private readonly clock: Clock,
    @Inject(NotificationsService) private readonly notifications: NotificationsService,
    @Inject(DebtCallsService) private readonly calls: DebtCallsService,
  ) {}

  /** Xodim yuboradigan matn maʼlumoti: ochiq hisoblar bir marta oʻqiladi. */
  async manualPayloader(students: readonly RawDebtorStudent[]) {
    const invoices = await this.repo.findOpenInvoicesForStudents(students.map((s) => s.id));
    const today = this.clock.today();
    return (s: RawDebtorStudent) =>
      reminderPayload(
        s,
        invoices.filter((i) => i.studentId === s.id),
        today,
      );
  }

  /** Xodim qo'lda: kuniga bitta; takror — dedupe kaliti (parallel bosish ham bitta xabar). */
  async sendManual(user: RequestUser, studentId: string): Promise<SendReminderResponse> {
    this.studentScope.assertUnrestricted(user);
    await this.studentScope.assertVisible(user, studentId);
    const debtors = await this.repo.findStudentsWithPositiveLedger(DEFAULT_BRANCH_ID);
    const student = debtors.find((s) => s.id === studentId);
    if (!student) throw new AppException(HttpStatus.BAD_REQUEST, 'BAD_REQUEST');
    await this.assertEnabled();
    const guardian = (await this.repo.findGuardians([studentId])).get(studentId)?.find(remindable);
    if (!guardian?.userId)
      throw new AppException(HttpStatus.CONFLICT, 'GUARDIAN_TELEGRAM_NOT_LINKED');

    // BR-21: kuniga bitta — bugun avtomatigi ketgan boʻlsa ham
    const { start } = tashkentDayRange(this.clock.today());
    if ((await this.repo.findReminded([studentId], start)).has(studentId))
      throw new AppException(HttpStatus.CONFLICT, 'REMINDER_ALREADY_SENT');
    const sentAt = await this.deliverManual(student, { ...guardian, userId: guardian.userId });
    if (!sentAt) throw new AppException(HttpStatus.CONFLICT, 'REMINDER_ALREADY_SENT');
    const counts = await this.repo.countRemindersForStudents([studentId]);
    return {
      success: true,
      reminderCount: counts.get(studentId) ?? 1,
      sentAt: sentAt.toISOString(),
    };
  }

  /** Navbatga qoʻyadi va yozib qoʻyadi; bugun shu oʻquvchi boʻyicha ketgan boʻlsa — `null`. */
  async deliverManual(
    student: RawDebtorStudent,
    guardian: { guardianId: string; userId: string },
  ): Promise<Date | null> {
    const sentAt = this.clock.now();
    const queued = await this.notifications.notify({
      userId: guardian.userId,
      type: 'billing_reminder',
      audience: 'guardian',
      payload: (await this.manualPayloader([student]))(student),
      dedupeKey: `remind:manual:${student.id}:${this.clock.today()}`,
      branchId: student.branchId,
    });
    if (!queued) return null;
    await this.repo.createReminders([
      {
        branchId: student.branchId,
        studentId: student.id,
        guardianId: guardian.guardianId,
        invoiceId: null,
        type: 'manual',
        debtAmount: student.debt,
        sentAt,
      },
    ]);
    return sentAt;
  }

  /** T-568: markaz sozlamasida «Toʻlov eslatmasi» yoqilganmi (oʻchiq boʻlsa yuborildi deb yozilmaydi). */
  private enabled(): Promise<boolean> {
    return this.notifications.isAllowed('guardian', 'billing_reminder');
  }

  /** Xodim yuborayotgan eslatma (bitta yoki koʻpchilikka): oʻchirilgan boʻlsa sababi aytiladi. */
  async assertEnabled(): Promise<void> {
    if (!(await this.enabled())) throw new AppException(HttpStatus.CONFLICT, 'REMINDER_OFF');
  }

  /**
   * BR-21: -3 kun, muddat kuni, +3, +7, keyin haftalik — 4 haftagacha; soʻng direktorga qoʻngʻiroq.
   * Bir o'quvchi — bitta xabar. Cheki tekshiruvda boʻlsa — kutiladi.
   */
  async processScheduledReminders(): Promise<{ sentCount: number }> {
    const byStudent = new Map<string, OpenInvoice[]>();
    for (const inv of await this.repo.findAllOpenInvoicesWithDetails())
      byStudent.set(inv.studentId, [...(byStudent.get(inv.studentId) ?? []), inv]);
    for (const id of await this.repo.findPendingReceipts([...byStudent.keys()]))
      byStudent.delete(id);
    await this.calls.askDirector(byStudent);
    if (!(await this.enabled())) return { sentCount: 0 };
    const guardians = await this.repo.findGuardians([...byStudent.keys()]);
    // Bugun xodimdan eslatma olgan — avtomatigi ertaga (bosqich oraligʻi yoʻqolmaydi)
    const { start } = tashkentDayRange(this.clock.today());
    const reminded = await this.repo.findRemindedGuardians(start, 'manual');

    let sentCount = 0;
    for (const [studentId, open] of byStudent) {
      const guardian = guardians.get(studentId)?.find(remindable);
      if (!guardian?.userId || reminded.has(guardian.guardianId)) continue;
      const due = await this.dueReminders(open);
      if (due.length === 0) continue;
      await this.sendScheduled({ ...guardian, userId: guardian.userId }, open, due);
      sentCount++;
    }
    this.logger.log(`BR-21 Eslatmalar yuborildi: ${sentCount} ta`);
    return { sentCount };
  }

  private async dueReminders(open: readonly OpenInvoice[]): Promise<DueReminder[]> {
    const today = this.clock.today();
    const due: DueReminder[] = [];
    for (const invoice of open) {
      const type = this.determineMilestoneType(invoice.dueDate, today);
      if (type && !(await this.repo.hasReminderForInvoiceAndType(invoice.invoiceId, type)))
        due.push({ invoice, type });
    }
    return due;
  }

  private async sendScheduled(
    guardian: { guardianId: string; userId: string },
    open: readonly OpenInvoice[],
    due: readonly DueReminder[],
  ): Promise<void> {
    const today = this.clock.today();
    const now = this.clock.now();
    const first = due[0]?.invoice;
    if (!first) return;
    const student = {
      id: first.studentId,
      fullName: first.studentName,
      debt: open.reduce((sum, i) => sum + i.outstanding, 0n),
    };
    await this.notifications.notify({
      userId: guardian.userId,
      type: 'billing_reminder',
      audience: 'guardian',
      payload: reminderPayload(student, open, today),
      // Kalit — bosqich, kun emas: xabar ketib yozuv qolib ketsa, ertaga oʻsha bosqich takrorlanmaydi
      dedupeKey: `remind:sched:${due.map((d) => `${d.invoice.invoiceId}-${d.type}`).join('-')}`,
      branchId: first.branchId,
    });
    await this.repo.createReminders(
      due.map(({ invoice, type }) => ({
        branchId: invoice.branchId,
        studentId: invoice.studentId,
        guardianId: guardian.guardianId,
        invoiceId: invoice.invoiceId,
        type,
        debtAmount: invoice.outstanding,
        overdueDays: Math.max(0, diffInDays(today, invoice.dueDate)),
        sentAt: now,
      })),
    );
  }

  /** Kechikkan kunlar: musbat — muddat o'tgan. Cron kechiksa oraliq eslatma yo'qolmaydi. */
  determineMilestoneType(dueDate: string, today: string): string | null {
    const days = diffInDays(today, dueDate);
    if (days >= CALL_AFTER_DAYS) return null;
    if (days >= 14) return `weekly_${Math.floor((days - 7) / 7)}`;
    if (days >= 7) return 'overdue_7';
    if (days >= 3) return 'overdue_3';
    if (days >= 0) return 'due_day';
    return days >= -3 ? 'due_minus_3' : null;
  }
}

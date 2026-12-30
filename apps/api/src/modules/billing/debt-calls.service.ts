import { Inject, Injectable } from '@nestjs/common';
import { CALL_AFTER_DAYS, type Clock } from '@lg/domain';
import { botMessages } from '@lg/i18n';
import { CLOCK_TOKEN } from '../../common/clock/clock.tokens.js';
import { NotificationsService } from '../notifications/index.js';
import { CALL_REMINDER, DebtorsRepository } from './debtors.repository.js';
import { diffInDays } from './debtors.service.js';

type OpenInvoice = Awaited<ReturnType<DebtorsRepository['findAllOpenInvoicesWithDetails']>>[number];

/** Bitta Telegram xabariga sigʻadigan ismlar; qolgani Qarzdorlar sahifasida. */
const MAX_NAMES = 100;

function message(names: readonly string[]): string {
  const c = botMessages.staffTask;
  const [first] = names;
  if (first && names.length === 1) return c.callOne.replace('{name}', first);
  const shown = names.slice(0, MAX_NAMES).map((n) => `• ${n}`);
  const rest = names.length - shown.length;
  return [c.callMany, ...shown, ...(rest ? [c.callMore.replace('{n}', String(rest))] : [])].join(
    '\n',
  );
}

/** BR-21: 4 haftadan beri kutilayotgan toʻlov — direktorga bitta xabar, har hisob uchun bir marta. */
@Injectable()
export class DebtCallsService {
  constructor(
    @Inject(DebtorsRepository) private readonly repo: DebtorsRepository,
    @Inject(NotificationsService) private readonly notifications: NotificationsService,
    @Inject(CLOCK_TOKEN) private readonly clock: Clock,
  ) {}

  /** `byStudent` — arxivda boʻlmagan va cheki tekshirilmayotganlarning ochiq hisoblari. */
  async askDirector(byStudent: ReadonlyMap<string, readonly OpenInvoice[]>): Promise<void> {
    const today = this.clock.today();
    const stale = await this.unasked(byStudent, today);
    const frozen = await this.repo.findFrozenStudents([...stale.keys()], today);
    for (const id of frozen) stale.delete(id);
    if (stale.size === 0) return;

    const students = [...stale.values()]
      .flatMap((list) => list.slice(0, 1))
      .sort((a, b) => a.studentName.localeCompare(b.studentName));
    const [only] = students;
    const queued = await this.notifications.notifyStaff({
      title: botMessages.staffTask.callTitle,
      body: message(students.map((s) => s.studentName)),
      dedupeKey: `call-director-${today}`,
      appLink: only && students.length === 1 ? `stu_${only.studentId}` : 'debt',
      roles: ['director'],
    });
    // Hech kimga navbatga tushmadi (direktor botga ulanmagan) — ertaga yana uriniladi
    if (queued === 0) return;

    const sentAt = this.clock.now();
    await this.repo.createReminders(
      [...stale.values()].flat().map((i) => ({
        branchId: i.branchId,
        studentId: i.studentId,
        guardianId: null,
        invoiceId: i.invoiceId,
        type: CALL_REMINDER,
        debtAmount: i.outstanding,
        overdueDays: diffInDays(today, i.dueDate),
        sentAt,
      })),
    );
  }

  /** 4 haftadan oshgan va direktorga hali aytilmagan hisoblar. */
  private async unasked(
    byStudent: ReadonlyMap<string, readonly OpenInvoice[]>,
    today: string,
  ): Promise<Map<string, OpenInvoice[]>> {
    const result = new Map<string, OpenInvoice[]>();
    for (const [studentId, open] of byStudent)
      for (const invoice of open) {
        if (diffInDays(today, invoice.dueDate) < CALL_AFTER_DAYS) continue;
        if (await this.repo.hasReminderForInvoiceAndType(invoice.invoiceId, CALL_REMINDER))
          continue;
        result.set(studentId, [...(result.get(studentId) ?? []), invoice]);
      }
    return result;
  }
}

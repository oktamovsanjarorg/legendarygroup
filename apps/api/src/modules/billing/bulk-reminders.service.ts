import { Inject, Injectable, Logger } from '@nestjs/common';
import {
  type BulkReminderPreview,
  type BulkReminderResponse,
  type DebtorListQueryInput,
  DEFAULT_BRANCH_ID,
} from '@lg/contracts';
import { type Clock, renderNotificationTemplate, tashkentDayRange } from '@lg/domain';
import { CLOCK_TOKEN } from '../../common/clock/clock.tokens.js';
import type { RequestUser } from '../auth/index.js';
import { StudentScopeService } from '../students/index.js';
import { DebtRemindersService, remindable } from './debt-reminders.service.js';
import { DebtorsRepository, type RawDebtorStudent } from './debtors.repository.js';
import { DebtorsService } from './debtors.service.js';

interface Target {
  student: RawDebtorStudent;
  guardian: { guardianId: string; userId: string; fullName: string };
}

/**
 * «N kishiga eslatish» (T-561, BR-21): avval kimga va qanday matn, keyin yuborish. Matn va navbat
 * — bitta eslatmaniki. Bugun eslatma olgan ota-onaga (avtomatik ham) ikkinchi marta ketmaydi.
 */
@Injectable()
export class BulkRemindersService {
  private readonly logger = new Logger(BulkRemindersService.name);

  constructor(
    @Inject(DebtorsRepository) private readonly repo: DebtorsRepository,
    @Inject(DebtorsService) private readonly debtors: DebtorsService,
    @Inject(DebtRemindersService) private readonly reminders: DebtRemindersService,
    @Inject(StudentScopeService) private readonly studentScope: StudentScopeService,
    @Inject(CLOCK_TOKEN) private readonly clock: Clock,
  ) {}

  async preview(user: RequestUser, query: DebtorListQueryInput): Promise<BulkReminderPreview> {
    await this.reminders.assertEnabled();
    const matched = await this.debtors.matching(user, query);
    const { targets, reminded } = await this.targets(matched.map((d) => d.id));
    const students = targets.map((x) => x.student);
    const payloadOf = await this.reminders.manualPayloader(students);
    const pending = await this.repo.findPendingReceipts(students.map((s) => s.id));
    return {
      items: targets.map(({ student, guardian }) => ({
        studentId: student.id,
        name: student.fullName,
        guardian: guardian.fullName,
        debt: student.debt.toString(),
        receiptPending: pending.has(student.id),
        text: renderNotificationTemplate('billing_reminder', payloadOf(student)).body,
      })),
      remindedToday: reminded,
    };
  }

  /** Faqat koʻrilganlar; har biri qayta tekshiriladi (orada toʻlagan yoki eslatma olgan boʻlsa). */
  async send(user: RequestUser, studentIds: readonly string[]): Promise<BulkReminderResponse> {
    this.studentScope.assertUnrestricted(user);
    await this.reminders.assertEnabled();
    const asked = [...new Set(studentIds)];
    const { targets } = await this.targets(asked);
    let sent = 0;
    for (const { student, guardian } of targets) {
      try {
        if (await this.reminders.deliverManual(student, guardian)) sent++;
      } catch (err) {
        // Bittasi navbatga tushmasa, qolganlari toʻxtamaydi; u «yetib bormagan»larda koʻrinadi
        this.logger.error({ err, studentId: student.id }, 'Eslatma navbatga tushmadi');
      }
    }
    return { sent, skipped: asked.length - sent };
  }

  /** Qarzi bor, arxivda emas, ota-onasi botda; bugun eslatma olganlari — alohida sanaladi. */
  private async targets(ids: readonly string[]): Promise<{ targets: Target[]; reminded: number }> {
    const wanted = new Map(ids.map((id, i) => [id, i]));
    const students = (await this.repo.findStudentsWithPositiveLedger(DEFAULT_BRANCH_ID))
      .filter((s) => wanted.has(s.id))
      .sort((a, b) => (wanted.get(a.id) ?? 0) - (wanted.get(b.id) ?? 0));
    const guardians = await this.repo.findGuardians(students.map((s) => s.id));
    const { start } = tashkentDayRange(this.clock.today());
    const already = await this.repo.findRemindedGuardians(start);
    const targets: Target[] = [];
    let reminded = 0;
    for (const student of students) {
      const g = guardians.get(student.id)?.find(remindable);
      if (!g?.userId) continue;
      if (already.has(g.guardianId)) reminded++;
      else targets.push({ student, guardian: { ...g, userId: g.userId } });
    }
    return { targets, reminded };
  }
}

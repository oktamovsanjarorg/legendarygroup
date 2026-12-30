import { HttpStatus, Inject, Injectable, Logger } from '@nestjs/common';
import type { ParentDigestReport } from '@lg/contracts';
import { addDays, type Clock } from '@lg/domain';
import { students } from '@lg/db';
import { eq } from 'drizzle-orm';
import { CLOCK_TOKEN } from '../../common/clock/clock.tokens.js';
import { DB_TOKEN } from '../../common/db/db.tokens.js';
import type { Database } from '@lg/db';
import { AppException } from '../../common/errors/app.exception.js';
import { capitalize, monthName } from '@lg/i18n';
import { EnvService } from '../../config/env.service.js';
import { NotificationsService } from '../notifications/index.js';
import { SettingsService } from '../settings/index.js';
import {
  attendanceText,
  hasDigestContent,
  oralText,
  paymentText,
  testsText,
} from './parent-digest-text.js';
import { ParentDigestRepository } from './parent-digest.repository.js';
import { isoWeekday } from './weekly-day.js';

/** To'liq hisobot: kimga qarz ko'rinishini chaqiruvchi hal qiladi (T-543). */
type FullDigest = ParentDigestReport & {
  paymentStatus: NonNullable<ParentDigestReport['paymentStatus']>;
};

@Injectable()
export class ParentDigestService {
  private readonly logger = new Logger(ParentDigestService.name);

  constructor(
    @Inject(ParentDigestRepository) private readonly repo: ParentDigestRepository,
    @Inject(NotificationsService) private readonly notifications: NotificationsService,
    @Inject(CLOCK_TOKEN) private readonly clock: Clock,
    @Inject(DB_TOKEN) private readonly db: Database,
    @Inject(EnvService) private readonly env: EnvService,
    @Inject(SettingsService) private readonly settings: SettingsService,
  ) {}

  /** Haftalik yoki oylik ota-ona hisoboti (FR-RPT-2, 3) */
  async getDigestReport(studentId: string, period: 'weekly' | 'monthly'): Promise<FullDigest> {
    const [student] = await this.db
      .select({ id: students.id, fullName: students.fullName })
      .from(students)
      .where(eq(students.id, studentId));
    if (!student) throw new AppException(HttpStatus.NOT_FOUND, 'NOT_FOUND');

    const { from, to } = this.resolveDateRange(period);

    const [att, avgGrade, activityGrade, comments, billing, testRes, oral] = await Promise.all([
      this.repo.getStudentAttendance(studentId, from, to),
      this.repo.getStudentAverageGrade(studentId, from, to, 'homework'),
      this.repo.getStudentAverageGrade(studentId, from, to, 'activity'),
      this.repo.getStudentComments(studentId, from, to),
      this.repo.getStudentBillingStatus(studentId, to),
      this.repo.getStudentTestResults(studentId, from, to),
      this.repo.getStudentOral(studentId, from, to),
    ]);

    const attendanceRatePercent =
      att.totalLessons > 0
        ? Math.round((att.attendedLessons * 1000) / att.totalLessons) / 10
        : null;

    return {
      studentId: student.id,
      studentName: student.fullName,
      periodType: period,
      periodFrom: from,
      periodTo: to,
      totalLessons: att.totalLessons,
      attendedLessons: att.attendedLessons,
      attendanceRatePercent,
      averageGrade: avgGrade,
      activityGrade,
      comments,
      paymentStatus: {
        status: billing.status,
        debtAmount: billing.debtAmount.toString(),
        overdueAmount: billing.overdueAmount.toString(),
        nextDueDate: billing.nextDueDate,
      },
      testResults: testRes,
      oral,
      // screens.md §5: `<bot>/app?startapp=rep_<id>` → MG-04 (`progress_` prefiksi Mini App'da yo'q edi).
      miniAppUrl: `https://t.me/${this.env.get('TELEGRAM_BOT_USERNAME')}/app?startapp=rep_${student.id}`,
    };
  }

  /** Har kuni 19:00 (cron): bugun markazning haftalik hisobot kuni boʻlsa (T-568, standart — yakshanba). */
  async dispatchWeeklyDue(): Promise<number> {
    const { notices } = await this.settings.getSettings();
    if (notices.weeklyReportDay !== isoWeekday(this.clock.today())) return 0;
    return this.dispatchWeeklyDigest();
  }

  /** Haftalik hisobotlarni ota-onalarga yuborish (FR-RPT-2). */
  async dispatchWeeklyDigest(): Promise<number> {
    if (!(await this.notifications.isAllowed('guardian', 'weekly_parent_report'))) return 0;
    const links = await this.repo.findAllGuardianStudents();
    let dispatched = 0;

    for (const link of links) {
      try {
        const report = await this.getDigestReport(link.studentId, 'weekly');
        if (!hasDigestContent(report)) continue;
        await this.notifications.notify({
          userId: link.guardianUserId,
          type: 'weekly_parent_report',
          audience: 'guardian',
          payload: {
            studentId: link.studentId,
            studentName: report.studentName,
            attendedLessons: report.attendedLessons,
            totalLessons: report.totalLessons,
            averageGrade: report.averageGrade,
            activityGrade: report.activityGrade,
            oral: oralText(report),
            paymentStatus: paymentText(report.paymentStatus),
            comments: report.comments[0] ?? '',
          },
          dedupeKey: `weekly:${report.periodFrom}:${link.studentId}:${link.guardianUserId}`,
          branchId: link.branchId,
        });
        dispatched++;
      } catch (err) {
        this.logger.error({ err, link }, 'Haftalik hisobot yuborishda xatolik');
      }
    }
    return dispatched;
  }

  /**
   * Cron 28–31-sanalarda ishlaydi, hisobot — faqat oyning oxirgi kuni: aks holda 28-sanada chala
   * oy ketib, dedupe tufayli to'lig'i umuman yuborilmasdi.
   */
  async dispatchMonthEnd(): Promise<number> {
    if (!addDays(this.clock.today(), 1).endsWith('-01')) return 0;
    return this.dispatchMonthlyDigest();
  }

  /** Oylik hisobotlarni yuborish (FR-RPT-3) */
  async dispatchMonthlyDigest(): Promise<number> {
    if (!(await this.notifications.isAllowed('guardian', 'monthly_parent_report'))) return 0;
    const links = await this.repo.findAllGuardianStudents();
    let dispatched = 0;

    for (const link of links) {
      try {
        const report = await this.getDigestReport(link.studentId, 'monthly');
        if (!hasDigestContent(report)) continue;
        await this.notifications.notify({
          userId: link.guardianUserId,
          type: 'monthly_parent_report',
          audience: 'guardian',
          payload: {
            studentId: link.studentId,
            studentName: report.studentName,
            month: capitalize(monthName(report.periodTo)),
            attendance: attendanceText(report),
            averageGrade: report.averageGrade,
            activityGrade: report.activityGrade,
            oral: oralText(report),
            testScore: testsText(report),
            // Oyning oxirgi, ota-onaga koʻrinadigan izohi; toʻlov bu yerga qoʻshilmaydi.
            comments: report.comments[0] ?? '',
          },
          dedupeKey: `monthly:${report.periodFrom}:${link.studentId}:${link.guardianUserId}`,
          branchId: link.branchId,
        });
        dispatched++;
      } catch (err) {
        this.logger.error({ err, link }, 'Oylik hisobot yuborishda xatolik');
      }
    }
    return dispatched;
  }

  private resolveDateRange(period: 'weekly' | 'monthly'): { from: string; to: string } {
    const to = this.clock.today();
    if (period === 'weekly') return { from: addDays(to, -6), to }; // 7 kun, bugun bilan

    // monthly: oyning 1-kunidan
    const from = `${to.slice(0, 7)}-01`;
    return { from, to };
  }
}

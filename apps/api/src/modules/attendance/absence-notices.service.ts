import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import {
  type AbsenceDay,
  type AbsenceNoticeItem,
  type AbsenceNoticeStatus,
  type BotAbsenceNoticeRequest,
  type BotAbsenceNoticeResult,
  type BotAbsenceOptionsResult,
  type CreateAbsenceNoticeRequest,
  DEFAULT_BRANCH_ID,
  type LessonDto,
  type ListAbsenceNoticesQuery,
} from '@lg/contracts';
import { type AbsenceNoticeRow, type Database, students } from '@lg/db';
import { addDays, type Clock, tashkentInstant } from '@lg/domain';
import { absenceReasonText } from '@lg/i18n';
import { eq } from 'drizzle-orm';
import { AuditService, SYSTEM_ACTOR } from '../../common/audit/audit.service.js';
import { CLOCK_TOKEN } from '../../common/clock/clock.tokens.js';
import { DB_TOKEN } from '../../common/db/db.tokens.js';
import { AppException } from '../../common/errors/app.exception.js';
import type { RequestUser } from '../auth/index.js';
import { StaffDirectoryService } from '../rbac/index.js';
import { EnrollmentsQueryService, StudentScopeService } from '../students/index.js';
import { AbsenceNoticesRepository } from './absence-notices.repository.js';
import { AbsencePeopleRepository } from './absence-people.repository.js';

/** Sana tanlovida nechta kun oldinga koʻrsatiladi. */
const DAYS_AHEAD = 14;

/** FR-ATT-7 «Darsga kelolmayman»: ota-ona, oʻquvchi va Admin dars boshlanguncha aytadi. */
@Injectable()
export class AbsenceNoticesService {
  constructor(
    @Inject(AbsenceNoticesRepository) private readonly repo: AbsenceNoticesRepository,
    @Inject(AbsencePeopleRepository) private readonly people: AbsencePeopleRepository,
    @Inject(StudentScopeService) private readonly scope: StudentScopeService,
    @Inject(EnrollmentsQueryService) private readonly enrollments: EnrollmentsQueryService,
    @Inject(StaffDirectoryService) private readonly staff: StaffDirectoryService,
    @Inject(AuditService) private readonly audit: AuditService,
    @Inject(DB_TOKEN) private readonly db: Database,
    @Inject(CLOCK_TOKEN) private readonly clock: Clock,
  ) {}

  private async findStudentName(studentId: string): Promise<string> {
    const [row] = await this.db
      .select({ fullName: students.fullName })
      .from(students)
      .where(eq(students.id, studentId));
    return row ? row.fullName : '—';
  }

  private started(lesson: LessonDto): boolean {
    return tashkentInstant(lesson.date, lesson.startTime) <= this.clock.now();
  }

  /** Oʻquvchining yaqin, hali boshlanmagan dars kunlari. Begona oʻquvchi — 404. */
  async days(actor: RequestUser, studentId: string): Promise<AbsenceDay[]> {
    const from = this.clock.today();
    const range = { from, to: addDays(from, DAYS_AHEAD) };
    const lessons = await this.enrollments.lessonsOf(actor, studentId, range);
    const reasons = await this.repo.reasonsByDate(studentId, from);
    const days = new Map<string, AbsenceDay>();
    for (const l of lessons) {
      if (l.status !== 'scheduled' || this.started(l)) continue;
      const day = days.get(l.date) ?? {
        date: l.date,
        lessons: [],
        reason: reasons.get(l.date) ?? null,
      };
      day.lessons.push({ startTime: l.startTime, groupName: l.group.name });
      days.set(l.date, day);
    }
    return [...days.values()].sort((a, b) => a.date.localeCompare(b.date));
  }

  /** Oʻtgan kun va hamma darsi boshlangan kun uchun «oldindan» deyilmaydi. */
  private async assertAhead(actor: RequestUser, dto: { studentId: string; date: string }) {
    if (dto.date < this.clock.today())
      throw new AppException(HttpStatus.BAD_REQUEST, 'ABSENCE_DATE_PAST');
    if (dto.date > this.clock.today()) return;
    const range = { from: dto.date, to: dto.date };
    const lessons = (await this.enrollments.lessonsOf(actor, dto.studentId, range)).filter(
      (l) => l.status !== 'cancelled',
    );
    if (lessons.length > 0 && lessons.every((l) => this.started(l)))
      throw new AppException(HttpStatus.CONFLICT, 'ABSENCE_LESSON_STARTED');
  }

  /** Oldindan sababli yo'qlik xabarini berish (FR-ATT-7). Ota-ona — farzandi, oʻquvchi — oʻzi. */
  async createNotice(
    actor: RequestUser,
    dto: CreateAbsenceNoticeRequest,
  ): Promise<AbsenceNoticeItem> {
    await this.scope.assertVisible(actor, dto.studentId);
    await this.assertAhead(actor, dto);
    const row = await this.repo.save({
      branchId: DEFAULT_BRANCH_ID,
      studentId: dto.studentId,
      guardianUserId: actor.id,
      date: dto.date,
      reason: dto.reason,
    });
    return this.toItem(row, await this.findStudentName(dto.studentId), actor.id);
  }

  /** Sababli xabarlar ro'yxati. Ota-ona va oʻquvchi faqat oʻzi aytganlarini koʻradi. */
  async listNotices(
    actor: RequestUser,
    query: ListAbsenceNoticesQuery,
  ): Promise<{ items: AbsenceNoticeItem[] }> {
    const isStaff = actor.role === 'admin' || actor.role === 'director';
    const rows = await this.repo.list({
      ...query,
      branchId: DEFAULT_BRANCH_ID,
      byUserId: isStaff ? undefined : actor.id,
    });
    return { items: rows.map((r) => this.toItem(r.notice, r.studentName, r.guardianName)) };
  }

  /** Sababli xabar holatini yangilash (Ustoz / Admin tasdiqlashi) */
  async updateStatus(
    actor: RequestUser,
    id: string,
    status: AbsenceNoticeStatus,
  ): Promise<AbsenceNoticeItem> {
    if (actor.role === 'guardian' || actor.role === 'student') {
      throw new AppException(HttpStatus.FORBIDDEN, 'FORBIDDEN');
    }
    const studentId = await this.repo.studentOf(id);
    if (!studentId) throw new AppException(HttpStatus.NOT_FOUND, 'NOT_FOUND');
    await this.scope.assertVisible(actor, studentId); // T-543: ustoz — faqat oʻz oʻquvchisi
    const updated = await this.repo.updateStatus(id, status);
    if (!updated) throw new AppException(HttpStatus.NOT_FOUND, 'NOT_FOUND');
    return this.toItem(updated, await this.findStudentName(updated.studentId), '—');
  }

  /** Bot: kim uchun va qaysi kunlar. Botga ulanmagan yoki xodim — boʻsh roʻyxat. */
  async optionsFor(telegramId: bigint): Promise<BotAbsenceOptionsResult> {
    const user = await this.staff.byTelegram(telegramId);
    if (!user) return { students: [] };
    const list = await this.people.studentsOf(user.id);
    return {
      students: await Promise.all(
        list.map(async (s) => ({
          ...s,
          days: await this.days(this.actorFor(user, s.self), s.id),
        })),
      ),
    };
  }

  /** Bot: tanlangan kun va sabab. Oila chegarasi — `relationOf`, qolgani Mini App bilan bir yoʻl. */
  async createFromBot(input: BotAbsenceNoticeRequest): Promise<BotAbsenceNoticeResult> {
    const user = await this.staff.byTelegram(input.telegramId);
    const relation = user ? await this.people.relationOf(user.id, input.studentId) : null;
    if (!user || !relation) return { status: 'gone' };
    const actor = this.actorFor(user, relation === 'student');
    const { studentId, date } = input;
    try {
      const reason = absenceReasonText(input.kind, input.text);
      const notice = await this.createNotice(actor, { studentId, date, reason });
      await this.audit.record(
        { ...SYSTEM_ACTOR, actorId: user.id, actorRole: actor.role },
        {
          action: 'absence_notice.create',
          entity: 'absence_notice',
          entityId: notice.id,
          after: { studentId, date, kind: input.kind, via: 'bot' },
        },
      );
      return { status: 'saved' };
    } catch (err) {
      const code = err instanceof AppException ? err.code : null;
      if (code === 'ABSENCE_DATE_PAST' || code === 'ABSENCE_LESSON_STARTED')
        return { status: 'late' };
      throw err;
    }
  }

  private actorFor(user: { id: string; pv: number }, self: boolean): RequestUser {
    return { id: user.id, pv: user.pv, role: self ? 'student' : 'guardian', sessionId: null };
  }

  private toItem(row: AbsenceNoticeRow, studentName: string, by: string): AbsenceNoticeItem {
    return {
      id: row.id,
      branchId: row.branchId,
      studentId: row.studentId,
      studentName,
      guardianUserId: row.guardianUserId,
      guardianName: by,
      date: row.date,
      reason: row.reason,
      status: row.status,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    };
  }
}

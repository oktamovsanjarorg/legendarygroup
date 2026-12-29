import { HttpStatus, Inject, Injectable, Logger } from '@nestjs/common';
import type {
  AttendanceRecord,
  AttendanceStatus,
  LessonAttendance,
  MarkAttendanceInput,
  StudentAttendanceHistoryQueryInput,
} from '@lg/contracts';
import type { Transaction } from '@lg/db';
import { canEditAttendance, type Clock, teacherEditUntil } from '@lg/domain';
import { type AuditContext, AuditService } from '../../common/audit/audit.service.js';
import { CLOCK_TOKEN } from '../../common/clock/clock.tokens.js';
import { AppException } from '../../common/errors/app.exception.js';
import type { RequestUser } from '../auth/index.js';
import { GroupScopeService, LessonHeldService } from '../org/index.js';
import { OutboxService } from '../outbox/index.js';
import { PermissionsService } from '../rbac/index.js';
import { StudentScopeService } from '../students/index.js';
import { AbsenceNoticesRepository } from './absence-notices.repository.js';
import { AbsenceReasonsRepository, markKey } from './absence-reasons.repository.js';
import { AttendanceRepository, type EnrichedAttendanceRow } from './attendance.repository.js';

/** Oldindan aytilgan sabab (FR-ATT-7) muzlatishdan (BR-9) ustun. */
function advanceReason(notice: string | undefined, freeze: string | null) {
  if (notice) return { advanceAbsenceReason: notice, advanceAbsenceSource: 'notice' as const };
  const source = freeze === null ? null : ('freeze' as const);
  return { advanceAbsenceReason: freeze, advanceAbsenceSource: source };
}

const isRow = <T>(r: T | undefined): r is T => r !== undefined;

/** Audit ko'rinishi: kim qanday belgilangan (BR-30 — o'tgan kun tuzatishida nima o'zgargani). */
const statusView = (items: readonly { studentId: string; status: string }[]) => ({
  marks: Object.fromEntries(items.map((i) => [i.studentId, i.status])),
});

@Injectable()
export class AttendanceService {
  private readonly logger = new Logger(AttendanceService.name);

  constructor(
    @Inject(AttendanceRepository) private readonly repo: AttendanceRepository,
    @Inject(GroupScopeService) private readonly groupScope: GroupScopeService,
    @Inject(StudentScopeService) private readonly studentScope: StudentScopeService,
    @Inject(CLOCK_TOKEN) private readonly clock: Clock,
    @Inject(AuditService) private readonly audit: AuditService,
    @Inject(LessonHeldService) private readonly held: LessonHeldService,
    @Inject(OutboxService) private readonly outbox: OutboxService,
    @Inject(AbsenceNoticesRepository) private readonly absenceRepo: AbsenceNoticesRepository,
    @Inject(AbsenceReasonsRepository) private readonly reasons: AbsenceReasonsRepository,
    @Inject(PermissionsService) private readonly permissions: PermissionsService,
  ) {}

  /** BR-30: o'tgan kunni tahrirlash — `attendance.edit_past` ruxsati (rol emas: override hisobga olinadi). */
  private async canEditPast(user: RequestUser): Promise<boolean> {
    return (await this.permissions.forUser(user.id, user.role, user.pv)).has(
      'attendance.edit_past',
    );
  }

  /** Dars davomati ma'lumotlari va kutilayotgan o'quvchilar ro'yxati (FR-ATT-1). */
  async getLessonAttendance(user: RequestUser, lessonId: string): Promise<LessonAttendance> {
    const lesson = await this.repo.findLessonById(lessonId);
    if (!lesson) throw new AppException(HttpStatus.NOT_FOUND, 'NOT_FOUND');

    await this.assertLessonAccess(user, lesson);

    const now = this.clock.now();
    const hasEditPast = await this.canEditPast(user);
    const policy = canEditAttendance({
      lessonDate: lesson.date,
      hasEditPastPermission: hasEditPast,
      now,
    });

    const expected = await this.repo.findExpectedStudents(lesson.groupId, lesson.date);
    const absenceMap = await this.absenceRepo.findMapForLesson(
      expected.map((s) => s.id),
      lesson,
    );
    const enrichedExpected = expected.map(({ freezeReason, ...s }) => {
      const notice = absenceMap.get(s.id);
      return { ...s, ...advanceReason(notice, freezeReason) };
    });
    const visible = new Set(expected.map((s) => s.id));
    const records = (await this.repo.findLessonAttendance(lessonId)).filter((r) =>
      visible.has(r.studentId),
    );
    const said = await this.reasons.reasonsOfLessons([lessonId]);

    return {
      lessonId: lesson.id,
      groupId: lesson.groupId,
      groupName: lesson.groupName,
      date: lesson.date,
      startTime: lesson.startTime,
      endTime: lesson.endTime,
      teacherId: lesson.teacherId ?? '',
      teacherName: lesson.teacherName ?? '—',
      canEdit: policy.allowed,
      editUntil: hasEditPast ? null : teacherEditUntil(lesson.date),
      records: records.map((r) => ({
        ...this.serializeRecord(r),
        ...(r.status === 'absent' ? { absenceReasons: said.get(markKey(r)) ?? [] } : {}),
      })),
      expectedStudents: enrichedExpected,
    };
  }

  /** Davomat belgilash / tahrirlash (FR-ATT-2, BR-30, BR-31, BR-32). */
  async markAttendance(
    user: RequestUser,
    lessonId: string,
    raw: MarkAttendanceInput,
    ctx: AuditContext,
  ): Promise<LessonAttendance> {
    const lesson = await this.repo.findLessonById(lessonId);
    if (!lesson) throw new AppException(HttpStatus.NOT_FOUND, 'NOT_FOUND');
    if (lesson.status === 'cancelled')
      throw new AppException(HttpStatus.CONFLICT, 'LESSON_CANCELLED');

    await this.assertLessonAccess(user, lesson);
    const now = this.clock.now();
    const policy = await this.assertAttendancePolicy(user, lesson, raw, now);
    const input = policy.past ? raw : await this.withAdvanceNotices(lesson, raw);

    const prevRecords = await this.repo.findLessonAttendance(lessonId);
    const prevMap = new Map(prevRecords.map((r) => [r.studentId, r]));

    const rowsToUpsert = input.items.map((item) => ({
      lessonId,
      studentId: item.studentId,
      status: item.status,
      lateMinutes: item.status === 'late' ? (item.lateMinutes ?? null) : null,
      // Yuborilmagan izoh — avvalgisi qoladi (Mini App izohsiz saqlaydi).
      note: item.note === undefined ? (prevMap.get(item.studentId)?.note ?? null) : item.note,
      markedBy: user.id,
      markedAt: now,
      clientMutationId: input.clientMutationId ?? null,
    }));

    // Yozuv, audit va event — bitta tranzaksiyada (yarmi yozilib qolmasin).
    await this.repo.transaction(async (tx) => {
      await this.repo.upsertAttendanceBatch(tx, rowsToUpsert);
      await this.held.markHeld(tx, lessonId);
      await this.audit.record(
        ctx,
        {
          action: policy.past ? 'attendance.edit_past' : 'attendance.mark',
          entity: 'attendance',
          entityId: lessonId,
          before: statusView(input.items.map((i) => prevMap.get(i.studentId)).filter(isRow)),
          after: {
            ...statusView(input.items),
            count: input.items.length,
            changeReason: input.changeReason || null,
            clientMutationId: input.clientMutationId ?? null,
          },
        },
        tx,
      );
      await this.publishAttendanceEvents(tx, {
        lessonId,
        items: input.items,
        prevMap,
        markedAt: now,
      });
    });
    return this.getLessonAttendance(user, lessonId);
  }

  /**
   * FR-ATT-7: oldindan aytgan oʻquvchi «kelmadi» deb kelsa (roʻyxat ochilgandan keyin aytilgan yoki
   * eski ilova) — «sababli» boʻladi va undan sabab soʻralmaydi. Oʻtgan kun tuzatishiga tegilmaydi.
   */
  private async withAdvanceNotices(
    lesson: { date: string; startTime: string },
    input: MarkAttendanceInput,
  ): Promise<MarkAttendanceInput> {
    const absent = input.items.filter((i) => i.status === 'absent').map((i) => i.studentId);
    const told = await this.absenceRepo.findMapForLesson(absent, lesson);
    if (told.size === 0) return input;
    const items = input.items.map((i) =>
      i.status === 'absent' && told.has(i.studentId) ? { ...i, status: 'excused' as const } : i,
    );
    return { ...input, items };
  }

  private async assertAttendancePolicy(
    user: RequestUser,
    lesson: { groupId: string; date: string },
    input: MarkAttendanceInput,
    now: Date,
  ) {
    const hasEditPast = await this.canEditPast(user);
    const policy = canEditAttendance({
      lessonDate: lesson.date,
      hasEditPastPermission: hasEditPast,
      now,
    });

    if (!policy.allowed) {
      throw new AppException(HttpStatus.CONFLICT, policy.reason ?? 'ATTENDANCE_LOCKED_PAST');
    }

    const expected = await this.repo.findExpectedStudents(lesson.groupId, lesson.date, true);
    const validStudentIds = new Set(expected.map((s) => s.id));
    for (const item of input.items) {
      if (!validStudentIds.has(item.studentId)) {
        throw new AppException(HttpStatus.BAD_REQUEST, 'STUDENT_NOT_ENROLLED');
      }
    }
    return policy;
  }

  private async publishAttendanceEvents(
    tx: Transaction,
    m: {
      lessonId: string;
      items: MarkAttendanceInput['items'];
      prevMap: Map<string, EnrichedAttendanceRow>;
      markedAt: Date;
    },
  ): Promise<void> {
    for (const item of m.items)
      await this.outbox.publish(
        'AttendanceMarked',
        {
          lessonId: m.lessonId,
          studentId: item.studentId,
          status: item.status,
          lateMinutes: item.status === 'late' ? (item.lateMinutes ?? null) : null,
          previousStatus: m.prevMap.get(item.studentId)?.status ?? null,
          markedAt: m.markedAt.toISOString(),
        },
        tx,
      );
  }

  /** O'quvchining davomat tarixi (ota-ona, ustoz, admin). */
  async getStudentHistory(user: RequestUser, query: StudentAttendanceHistoryQueryInput) {
    await this.studentScope.assertVisible(user, query.studentId);
    const rows = await this.repo.findStudentAttendance(query.studentId, query.from, query.to);
    // BR-31a: sabab va kim aytgani — xodimga; oila bir-birining javobini koʻrmaydi.
    if (user.role === 'guardian' || user.role === 'student') return rows;
    const said = await this.reasons.reasonsOfStudent(query.studentId);
    return rows.map((r) =>
      r.status === 'absent'
        ? {
            ...r,
            absenceReasons: said.get(markKey({ ...r, studentId: query.studentId })) ?? [],
          }
        : r,
    );
  }

  private async assertLessonAccess(
    user: RequestUser,
    lesson: { groupId: string; teacherId: string | null; date: string },
  ): Promise<void> {
    if (user.role === 'admin' || user.role === 'director') return;
    if (user.role === 'teacher') {
      // 02 §3: oʻrinbosarga dars kuni tugagach yopiladi; ketgan ustozga ham (Q-64)
      if (lesson.teacherId === user.id && lesson.date >= this.clock.today()) return;
      await this.groupScope.assertVisible(user, lesson.groupId);
      return;
    }
    throw new AppException(HttpStatus.FORBIDDEN, 'FORBIDDEN');
  }

  private serializeRecord(r: EnrichedAttendanceRow): AttendanceRecord {
    return {
      id: r.id,
      lessonId: r.lessonId,
      studentId: r.studentId,
      studentName: r.studentName,
      studentCode: `LG-${r.studentCode}`,
      status: r.status as AttendanceStatus,
      lateMinutes: r.lateMinutes,
      note: r.note,
      markedBy: r.markedBy,
      markedByName: r.markedByName,
      markedAt: r.markedAt.toISOString(),
      createdAt: r.createdAt.toISOString(),
      updatedAt: r.updatedAt.toISOString(),
    };
  }
}

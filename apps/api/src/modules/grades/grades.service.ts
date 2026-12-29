import { HttpStatus, Inject, Injectable, Logger, Optional } from '@nestjs/common';
import type {
  GradedKind,
  GradeRecord,
  LessonGradesResponse,
  SetLessonGradesInput,
  StudentGradesQueryInput,
  TeacherComment,
  TeacherCommentVisibility,
} from '@lg/contracts';
import type { Transaction } from '@lg/db';
import { canWriteGrade, type Clock, validateGradeKind, validateGradeValue } from '@lg/domain';
import { type AuditContext, AuditService } from '../../common/audit/audit.service.js';
import { CLOCK_TOKEN } from '../../common/clock/clock.tokens.js';
import { AppException } from '../../common/errors/app.exception.js';
import type { RequestUser } from '../auth/index.js';
import { GroupScopeService } from '../org/index.js';
import { OutboxService } from '../outbox/index.js';
import { StudentScopeService } from '../students/index.js';
import { TelegramOutbox } from '../telegram/index.js';
import {
  type EnrichedCommentRow,
  type EnrichedGradeRow,
  GradesRepository,
} from './grades.repository.js';

/** Ichki izohlarni faqat xodim koʻradi; ota-ona va oʻquvchi — faqat `guardian` izohlar (T-126). */
const isStaffRole = (role: RequestUser['role']) =>
  role === 'director' || role === 'admin' || role === 'teacher';

const gradeView = (g: { studentId: string; kind: string; value: number }) => ({
  studentId: g.studentId,
  kind: g.kind,
  value: g.value,
});

@Injectable()
export class GradesService {
  private readonly logger = new Logger(GradesService.name);

  constructor(
    @Inject(GradesRepository) private readonly repo: GradesRepository,
    @Inject(GroupScopeService) private readonly groupScope: GroupScopeService,
    @Inject(StudentScopeService) private readonly studentScope: StudentScopeService,
    @Inject(AuditService) private readonly audit: AuditService,
    @Inject(OutboxService) private readonly outbox: OutboxService,
    @Inject(CLOCK_TOKEN) private readonly clock: Clock,
    @Optional() @Inject(TelegramOutbox) private readonly telegramOutbox?: TelegramOutbox,
  ) {}

  /** Dars baholari va izohlarini olish (FR-GRD-1). */
  async getLessonGrades(user: RequestUser, lessonId: string): Promise<LessonGradesResponse> {
    const lesson = await this.repo.findLessonWithGroup(lessonId);
    if (!lesson) throw new AppException(HttpStatus.NOT_FOUND, 'NOT_FOUND');

    await this.assertLessonAccess(user, lesson);

    const gradesList = await this.repo.findGradesForLesson(lessonId);
    const commentsList = await this.repo.findCommentsForLesson(lessonId);

    // Ota-ona ko'rmaydigan internal izohlarni filtrlaymiz agar kerak bo'lsa
    const isStaff = isStaffRole(user.role);
    const filteredComments = isStaff
      ? commentsList
      : commentsList.filter((c) => c.visibility === 'guardian');

    return {
      lessonId: lesson.id,
      groupId: lesson.groupId,
      groupName: lesson.groupName,
      date: lesson.date,
      scale: lesson.gradingConfig.scale,
      allowedKinds: lesson.gradingConfig.kinds,
      grades: gradesList.map((g) => this.serializeGrade(g)),
      comments: filteredComments.map((c) => this.serializeComment(c)),
    };
  }

  /** Dars baholari va izohlarini qo'yish / tahrirlash (FR-GRD-1, 2, BR-33). */
  async setLessonGrades(
    user: RequestUser,
    lessonId: string,
    input: SetLessonGradesInput,
    ctx: AuditContext,
  ): Promise<LessonGradesResponse> {
    const lesson = await this.repo.findLessonWithGroup(lessonId);
    if (!lesson) throw new AppException(HttpStatus.NOT_FOUND, 'NOT_FOUND');
    if (lesson.status === 'cancelled')
      throw new AppException(HttpStatus.CONFLICT, 'LESSON_CANCELLED');

    await this.assertLessonAccess(user, lesson);
    this.assertDate(user, lesson.date);
    this.assertValues(lesson.gradingConfig, input);
    await this.assertEnrolled(lesson, input);

    const before = await this.repo.findGradesForLesson(lessonId);
    const touched = new Set(input.grades.map((g) => `${g.studentId}:${g.kind}`));
    await this.repo.transaction(async (tx) => {
      await this.repo.upsertGradesBatch(
        tx,
        input.grades.map((item) => ({
          lessonId,
          studentId: item.studentId,
          kind: item.kind,
          value: item.value,
          createdBy: user.id,
        })),
      );
      const added = await this.repo.insertCommentsBatch(
        tx,
        input.comments.map((c) => ({
          studentId: c.studentId,
          groupId: lesson.groupId,
          lessonId: lesson.id,
          text: c.text,
          visibility: c.visibility,
          createdBy: user.id,
        })),
      );
      await this.announceComments(added, tx);
      await this.audit.record(
        ctx,
        {
          action: 'grade.write',
          entity: 'grade',
          entityId: lessonId,
          // BR-37: muddat yoʻq — nima oʻzgargani (eski → yangi) auditda qoladi.
          before: {
            grades: before.filter((g) => touched.has(`${g.studentId}:${g.kind}`)).map(gradeView),
          },
          after: {
            grades: input.grades.map(gradeView),
            commentsCount: input.comments.length,
            ...(input.reason ? { reason: input.reason } : {}),
          },
        },
        tx,
      );
    });

    return this.getLessonGrades(user, lessonId);
  }

  /** BR-31b: ota-ona botiga — faqat yangi yozilgani va ota-onaga atalgani (ichki izoh ketmaydi). */
  private async announceComments(
    added: readonly { id: string; visibility: string }[],
    tx: Transaction,
  ): Promise<void> {
    for (const c of added)
      if (c.visibility === 'guardian')
        await this.outbox.publish('TeacherCommentAdded', { commentId: c.id }, tx);
  }

  /** O'quvchining baholar tarixi va izohlari. */
  async getStudentGradesHistory(user: RequestUser, query: StudentGradesQueryInput) {
    await this.studentScope.assertVisible(user, query.studentId);
    const isStaff = isStaffRole(user.role);
    // BR-32: ustoz — faqat oʻz guruhlaridagi baho va (ichki) izohlar
    const groups = user.role === 'teacher' ? this.groupScope.activeAssignments(user.id) : undefined;

    const gradesHistory = await this.repo.findStudentGrades(query, groups);
    const commentsHistory = await this.repo.findStudentComments(query.studentId, isStaff, groups);

    return {
      studentId: query.studentId,
      grades: gradesHistory,
      comments: commentsHistory,
    };
  }

  /** BR-37: muddat yoʻq; ustoz faqat hali boʻlmagan darsga baho qoʻya olmaydi. */
  private assertDate(user: RequestUser, lessonDate: string): void {
    const role = user.role === 'teacher' ? 'teacher' : 'admin';
    if (!canWriteGrade({ role, lessonDate }, this.clock.now()).allowed)
      throw new AppException(HttpStatus.CONFLICT, 'GRADE_FUTURE');
  }

  /** BR-33: tur guruh sozlamasida yoqilgan, qiymat shkala ichida. */
  private assertValues(
    config: {
      scale: Parameters<typeof validateGradeValue>[0];
      kinds: Parameters<typeof validateGradeKind>[0];
    },
    input: SetLessonGradesInput,
  ): void {
    for (const item of input.grades) {
      if (!validateGradeKind(config.kinds, item.kind))
        throw new AppException(HttpStatus.BAD_REQUEST, 'GRADE_KIND_NOT_ALLOWED');
      if (!validateGradeValue(config.scale, item.value))
        throw new AppException(HttpStatus.BAD_REQUEST, 'GRADE_SCALE_EXCEEDED');
    }
  }

  /** BR-32: baho va izoh — faqat dars sanasida guruhda bo'lgan o'quvchiga. */
  private async assertEnrolled(
    lesson: { groupId: string; date: string },
    input: SetLessonGradesInput,
  ): Promise<void> {
    const ids = [...new Set([...input.grades, ...input.comments].map((x) => x.studentId))];
    const enrolled = await this.repo.enrolledOn(lesson.groupId, lesson.date, ids);
    if (ids.some((id) => !enrolled.has(id)))
      throw new AppException(HttpStatus.BAD_REQUEST, 'STUDENT_NOT_ENROLLED');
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

  private serializeGrade(g: EnrichedGradeRow): GradeRecord {
    return {
      id: g.id,
      lessonId: g.lessonId,
      studentId: g.studentId,
      studentName: g.studentName,
      studentCode: `LG-${g.studentCode}`,
      kind: g.kind as GradedKind,
      value: g.value,
      createdBy: g.createdBy,
      createdByName: g.createdByName,
      createdAt: g.createdAt.toISOString(),
      updatedAt: g.updatedAt.toISOString(),
    };
  }

  private serializeComment(c: EnrichedCommentRow): TeacherComment {
    return {
      id: c.id,
      studentId: c.studentId,
      studentName: c.studentName,
      groupId: c.groupId,
      groupName: c.groupName,
      lessonId: c.lessonId,
      text: c.text,
      visibility: c.visibility as TeacherCommentVisibility,
      createdBy: c.createdBy,
      createdByName: c.createdByName,
      createdAt: c.createdAt.toISOString(),
      updatedAt: c.updatedAt.toISOString(),
    };
  }
}

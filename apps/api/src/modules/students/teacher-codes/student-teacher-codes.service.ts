import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import type {
  SetStudentTeacherCodeRequest,
  StudentTeacherCode,
  StudentTeacherCodes,
  TeacherCodeSuggestion,
} from '@lg/contracts';
import { type Database, enrollments, teacherStudentCodes, type Transaction } from '@lg/db';
import type { Clock } from '@lg/domain';
import { and, eq, gte, isNull, or } from 'drizzle-orm';
import type { AuditContext } from '../../../common/audit/audit.service.js';
import { CLOCK_TOKEN } from '../../../common/clock/clock.tokens.js';
import { DB_TOKEN } from '../../../common/db/db.tokens.js';
import { AppException } from '../../../common/errors/app.exception.js';
import type { RequestUser } from '../../auth/index.js';
import { GroupsQueryService } from '../../org/index.js';
import { StaffDirectoryService } from '../../rbac/index.js';
import { StudentScopeService } from '../student-scope.service.js';
import { TeacherCodeAssigner } from './teacher-code-assigner.service.js';
import { codesOf, ownerOf } from './teacher-codes.repository.js';

interface TeacherGroups {
  teacherId: string;
  groupIds: string[];
}

/**
 * T-554 (Q-146): titul kodi direktor va administratorda — yangi oʻquvchi formasi va oʻquvchi
 * kartasi. Ustoz bu yerda faqat oʻzining kodini koʻradi (boshqa ustozniki — yoʻq).
 */
@Injectable()
export class StudentTeacherCodesService {
  constructor(
    @Inject(DB_TOKEN) private readonly db: Database,
    @Inject(CLOCK_TOKEN) private readonly clock: Clock,
    @Inject(GroupsQueryService) private readonly groups: GroupsQueryService,
    @Inject(StaffDirectoryService) private readonly staff: StaffDirectoryService,
    @Inject(StudentScopeService) private readonly scope: StudentScopeService,
    @Inject(TeacherCodeAssigner) private readonly assigner: TeacherCodeAssigner,
  ) {}

  /** Forma: guruh ustozi, boʻsh kod va (yozilgan boʻlsa) kod kimniki. */
  async suggestion(q: {
    groupId: string;
    studentId?: string | undefined;
    code?: number | undefined;
  }): Promise<TeacherCodeSuggestion> {
    return this.db.transaction(async (tx) => {
      const teacherId = (await this.groups.mainTeachers(tx, [q.groupId])).get(q.groupId);
      if (!teacherId) return { teacher: null, current: null, suggested: null, takenBy: null };
      const names = await this.staff.namesOf([teacherId]);
      const owner = q.code === undefined ? null : await ownerOf(tx, teacherId, q.code);
      const own = q.studentId ? (await codesOf(tx, teacherId)).get(q.studentId) : undefined;
      return {
        teacher: { id: teacherId, fullName: names.get(teacherId) ?? '—' },
        current: own ?? null,
        suggested: await this.assigner.suggest(tx, teacherId, q.groupId),
        takenBy: owner && owner.studentId !== q.studentId ? owner.fullName : null,
      };
    });
  }

  async list(user: RequestUser, studentId: string): Promise<StudentTeacherCodes> {
    if (user.role === 'student' || user.role === 'guardian')
      throw new AppException(HttpStatus.FORBIDDEN, 'FORBIDDEN');
    await this.scope.assertVisible(user, studentId);
    const items = await this.items(this.db, studentId);
    return {
      items: user.role === 'teacher' ? items.filter((i) => i.teacherId === user.id) : items,
    };
  }

  /** Kartadan oʻzgartirish: faqat oʻquvchining hozirgi guruhi ustozida. */
  async set(
    ctx: AuditContext,
    user: RequestUser,
    studentId: string,
    req: SetStudentTeacherCodeRequest,
  ): Promise<StudentTeacherCodes> {
    await this.scope.assertVisible(user, studentId);
    return this.db.transaction(async (tx) => {
      const teacher = (await this.teachers(tx, studentId)).find(
        (t) => t.teacherId === req.teacherId,
      );
      const groupId = teacher?.groupIds[0];
      if (!groupId) throw new AppException(HttpStatus.NOT_FOUND, 'NOT_FOUND');
      await this.assigner.set(ctx, tx, { ...req, groupId, studentId });
      return { items: await this.items(tx, studentId) };
    });
  }

  private async items(db: Database | Transaction, studentId: string) {
    const teachers = await this.teachers(db, studentId);
    const names = await this.staff.namesOf(teachers.map((t) => t.teacherId));
    const groupNames = await this.groups.namesOf(teachers.flatMap((t) => t.groupIds));
    const rows = await db
      .select({ teacherId: teacherStudentCodes.teacherId, code: teacherStudentCodes.code })
      .from(teacherStudentCodes)
      .where(eq(teacherStudentCodes.studentId, studentId));
    const codes = new Map(rows.map((r) => [r.teacherId, r.code]));
    return teachers.map((t): StudentTeacherCode => ({
      teacherId: t.teacherId,
      teacherName: names.get(t.teacherId) ?? '—',
      groups: t.groupIds.map((id) => ({ id, name: groupNames.get(id) ?? '—' })),
      code: codes.get(t.teacherId) ?? null,
    }));
  }

  /** Oʻquvchining hozirgi guruhlari — asosiy ustozlar boʻyicha. */
  private async teachers(db: Database | Transaction, studentId: string): Promise<TeacherGroups[]> {
    const open = await db
      .selectDistinct({ groupId: enrollments.groupId })
      .from(enrollments)
      .where(
        and(
          eq(enrollments.studentId, studentId),
          or(isNull(enrollments.endDate), gte(enrollments.endDate, this.clock.today())),
        ),
      );
    const mains = await this.groups.mainTeachers(
      db,
      open.map((e) => e.groupId),
    );
    const by = new Map<string, string[]>();
    for (const [groupId, teacherId] of mains)
      by.set(teacherId, [...(by.get(teacherId) ?? []), groupId]);
    return [...by].map(([teacherId, groupIds]) => ({ teacherId, groupIds }));
  }
}

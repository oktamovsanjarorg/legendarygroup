import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import type { SaveTeacherCodesRequest, TeacherCodesResult } from '@lg/contracts';
import {
  type Database,
  enrollments,
  isUniqueViolation,
  students,
  teacherStudentCodes,
  type Transaction,
} from '@lg/db';
import type { Clock } from '@lg/domain';
import { and, asc, eq, gte, inArray, isNull, lte, or } from 'drizzle-orm';
import { type AuditContext, AuditService } from '../../../common/audit/audit.service.js';
import { CLOCK_TOKEN } from '../../../common/clock/clock.tokens.js';
import { DB_TOKEN } from '../../../common/db/db.tokens.js';
import { AppException } from '../../../common/errors/app.exception.js';
import type { RequestUser } from '../../auth/index.js';
import { GroupScopeService } from '../../org/index.js';
import { TeacherCodeAssigner } from './teacher-code-assigner.service.js';
import { suggestCodes } from './teacher-codes.policy.js';
import { codesOf, lockCodes, ownerOf } from './teacher-codes.repository.js';

const CODE_UQ = 'teacher_student_codes_teacher_code_uq';

/**
 * Ustozning oʻz oʻquvchi kodlari sahifasi (T-128, Q-92): oʻz guruhidagi (bugun yozilgan)
 * oʻquvchilar; boshqa ustoz kodlari koʻrinmaydi. Direktor/administrator — `StudentTeacherCodesService`.
 */
@Injectable()
export class TeacherCodesService {
  constructor(
    @Inject(DB_TOKEN) private readonly db: Database,
    @Inject(CLOCK_TOKEN) private readonly clock: Clock,
    @Inject(AuditService) private readonly audit: AuditService,
    @Inject(GroupScopeService) private readonly groups: GroupScopeService,
    @Inject(TeacherCodeAssigner) private readonly assigner: TeacherCodeAssigner,
  ) {}

  async list(user: RequestUser, groupId: string): Promise<TeacherCodesResult> {
    await this.assertTeacherOf(user, groupId);
    return this.listIn(this.db, user.id, groupId);
  }

  async save(
    ctx: AuditContext,
    user: RequestUser,
    req: SaveTeacherCodesRequest,
  ): Promise<TeacherCodesResult> {
    await this.assertTeacherOf(user, req.groupId);
    try {
      return await this.db.transaction(async (tx) => {
        const roster = new Set((await this.roster(tx, req.groupId)).map((r) => r.id));
        if (req.items.some((i) => !roster.has(i.studentId))) {
          throw new AppException(HttpStatus.NOT_FOUND, 'STUDENT_NOT_FOUND');
        }
        await lockCodes(
          tx,
          user.id,
          req.items.map((i) => i.studentId),
        );
        await this.assertFree(tx, user.id, req);
        const before = await this.codesFor(
          user.id,
          req.items.map((i) => i.studentId),
          tx,
        );
        await this.replace(tx, user.id, req.items);
        for (const i of req.items) {
          const old = before.get(i.studentId) ?? null;
          if (old === i.code) continue;
          await this.audit.record(
            ctx,
            {
              action: 'student.teacher_code_set',
              entity: 'student',
              entityId: i.studentId,
              before: { code: old },
              after: { code: i.code },
            },
            tx,
          );
        }
        return this.listIn(tx, user.id, req.groupId);
      });
    } catch (err) {
      if (isUniqueViolation(err, CODE_UQ)) {
        throw new AppException(HttpStatus.CONFLICT, 'STUDENT_CODE_TAKEN');
      }
      throw err;
    }
  }

  /** Band kod (shu soʻrovda boʻshatilmayotgani) — 409: kimniki va boʻsh kod (T-554). */
  private async assertFree(
    tx: Transaction,
    teacherId: string,
    { groupId, items }: SaveTeacherCodesRequest,
  ): Promise<void> {
    const mine = new Set(items.map((i) => i.studentId));
    for (const { code } of items) {
      const owner = code === null ? null : await ownerOf(tx, teacherId, code);
      if (code !== null && owner && !mine.has(owner.studentId))
        throw await this.assigner.taken(tx, { teacherId, groupId, code }, owner.fullName);
    }
  }

  /** Test importi/shabloni uchun (tests moduli): ustozning shu oʻquvchilarga bergan kodlari. */
  async codesFor(
    teacherId: string,
    studentIds: readonly string[],
    tx: Transaction | Database = this.db,
  ): Promise<Map<string, number>> {
    if (studentIds.length === 0) return new Map();
    const rows = await tx
      .select({ studentId: teacherStudentCodes.studentId, code: teacherStudentCodes.code })
      .from(teacherStudentCodes)
      .where(
        and(
          eq(teacherStudentCodes.teacherId, teacherId),
          inArray(teacherStudentCodes.studentId, [...studentIds]),
        ),
      );
    return new Map(rows.map((r) => [r.studentId, r.code]));
  }

  /** Test importi uchun: shu ustozlar bergan hamma kod (oʻquvchi → kodlari), testda yoʻq oʻquvchilarniki ham. */
  async codesOfTeachers(teacherIds: readonly string[]): Promise<Map<string, number[]>> {
    const out = new Map<string, number[]>();
    for (const id of new Set(teacherIds))
      for (const [studentId, code] of await codesOf(this.db, id))
        out.set(studentId, [...(out.get(studentId) ?? []), code]);
    return out;
  }

  /** Almashtirish (A:1↔B:2) bir soʻrovda ishlashi uchun — avval oʻchiriladi, keyin yoziladi. */
  private async replace(
    tx: Transaction,
    teacherId: string,
    items: SaveTeacherCodesRequest['items'],
  ): Promise<void> {
    await tx.delete(teacherStudentCodes).where(
      and(
        eq(teacherStudentCodes.teacherId, teacherId),
        inArray(
          teacherStudentCodes.studentId,
          items.map((i) => i.studentId),
        ),
      ),
    );
    const rows = items.flatMap((i) =>
      i.code === null ? [] : [{ teacherId, studentId: i.studentId, code: i.code }],
    );
    if (rows.length > 0) await tx.insert(teacherStudentCodes).values(rows);
  }

  private async listIn(
    tx: Transaction | Database,
    teacherId: string,
    groupId: string,
  ): Promise<TeacherCodesResult> {
    const roster = await this.roster(tx, groupId);
    const byStudent = await codesOf(tx, teacherId);
    const rows = roster.map((r) => ({ studentId: r.id, code: byStudent.get(r.id) ?? null }));
    const suggested = suggestCodes(rows, new Set(byStudent.values()));
    return {
      items: roster.map((r) => ({
        studentId: r.id,
        fullName: r.fullName,
        code: byStudent.get(r.id) ?? null,
        suggested: suggested.get(r.id) ?? null,
      })),
    };
  }

  /** Guruhga bugun yozilgan faol oʻquvchilar (ism boʻyicha). */
  private roster(tx: Transaction | Database, groupId: string) {
    const today = this.clock.today();
    return tx
      .select({ id: students.id, fullName: students.fullName })
      .from(enrollments)
      .innerJoin(students, eq(students.id, enrollments.studentId))
      .where(
        and(
          eq(enrollments.groupId, groupId),
          lte(enrollments.startDate, today),
          or(isNull(enrollments.endDate), gte(enrollments.endDate, today)),
          isNull(students.archivedAt),
        ),
      )
      .orderBy(asc(students.fullName));
  }

  /** Faqat ustoz (oʻz kod bazasi); begona guruh — 404 (mavjudligi oshkor qilinmaydi). */
  private async assertTeacherOf(user: RequestUser, groupId: string): Promise<void> {
    if (user.role !== 'teacher') throw new AppException(HttpStatus.FORBIDDEN, 'FORBIDDEN');
    await this.groups.assertVisible(user, groupId);
  }
}

import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import type { TeacherCodeTakenDetails } from '@lg/contracts';
import { teacherStudentCodes, type Transaction } from '@lg/db';
import type { Clock } from '@lg/domain';
import { and, eq } from 'drizzle-orm';
import { type AuditContext, AuditService } from '../../../common/audit/audit.service.js';
import { CLOCK_TOKEN } from '../../../common/clock/clock.tokens.js';
import { AppException } from '../../../common/errors/app.exception.js';
import { GroupsQueryService } from '../../org/index.js';
import {
  codesOf,
  freeCodes,
  groupStudents,
  lockCodes,
  ownerOf,
} from './teacher-codes.repository.js';

/** Taklifda guruhdosh boʻlmagan (hali yaratilmagan) oʻquvchi oʻrnida turadi. */
const NEW_STUDENT = 'new';

interface CodeTarget {
  teacherId: string;
  groupId: string;
  studentId: string;
}

/**
 * Titul kodini avtomatik berish (T-554, Q-146): guruhga yozilgan oʻquvchiga guruhning asosiy
 * ustozidagi boʻsh kod. Bor kod hech qachon oʻzgarmaydi — faqat xodim oʻzi yozsa.
 */
@Injectable()
export class TeacherCodeAssigner {
  constructor(
    @Inject(CLOCK_TOKEN) private readonly clock: Clock,
    @Inject(AuditService) private readonly audit: AuditService,
    @Inject(GroupsQueryService) private readonly groups: GroupsQueryService,
  ) {}

  /** Guruhga yozish tranzaksiyasi ichida. `code` — xodim yozgani; yoʻq — bor kod qoladi yoki yangisi. */
  async onEnroll(
    ctx: AuditContext,
    tx: Transaction,
    e: { groupId: string; studentId: string; code?: number | undefined },
  ): Promise<void> {
    const teacherId = (await this.groups.mainTeachers(tx, [e.groupId])).get(e.groupId);
    if (!teacherId) return;
    if (e.code !== undefined) {
      await this.set(ctx, tx, { ...e, teacherId, code: e.code });
      return;
    }
    await this.fill(ctx, tx, { teacherId, groupId: e.groupId, studentIds: [e.studentId] });
  }

  /** Guruhdagi kodi yoʻqlarning hammasiga; qaytaradi — nechta kod berildi. Qayta chaqirish xavfsiz. */
  async ensureGroup(
    ctx: AuditContext,
    tx: Transaction,
    p: { groupId: string; teacherId: string },
  ): Promise<number> {
    const codes = await codesOf(tx, p.teacherId);
    const mates = await groupStudents(tx, p.groupId, this.clock.today());
    const studentIds = mates.map((m) => m.studentId).filter((id) => !codes.has(id));
    return studentIds.length === 0 ? 0 : this.fill(ctx, tx, { ...p, studentIds });
  }

  /** Xodim yozgan kod; band boʻlsa — 409: kimniki va boʻsh kod taklifi. */
  async set(ctx: AuditContext, tx: Transaction, p: CodeTarget & { code: number }): Promise<void> {
    const { teacherId, studentId, code } = p;
    await lockCodes(tx, teacherId, [studentId]);
    const old = (await codesOf(tx, teacherId)).get(studentId) ?? null;
    if (old === code) return;
    const owner = await ownerOf(tx, teacherId, code);
    if (owner) throw await this.taken(tx, p, owner.fullName);
    if (old === null) await tx.insert(teacherStudentCodes).values({ teacherId, studentId, code });
    else
      await tx
        .update(teacherStudentCodes)
        .set({ code })
        .where(
          and(
            eq(teacherStudentCodes.teacherId, teacherId),
            eq(teacherStudentCodes.studentId, studentId),
          ),
        );
    await this.record(ctx, tx, { teacherId, studentId, before: old, code });
  }

  /** Guruhga yangi keladigan oʻquvchi uchun boʻsh kod (hali saqlanmaydi). */
  async suggest(tx: Transaction, teacherId: string, groupId: string): Promise<number | null> {
    const today = this.clock.today();
    const free = await freeCodes(tx, { teacherId, groupId, today, studentIds: [NEW_STUDENT] });
    return free.get(NEW_STUDENT) ?? null;
  }

  async taken(
    tx: Transaction,
    p: { teacherId: string; groupId: string; code: number },
    takenBy: string,
  ): Promise<AppException> {
    const suggested = await this.suggest(tx, p.teacherId, p.groupId);
    const details: TeacherCodeTakenDetails = { code: p.code, takenBy, suggested };
    return new AppException(HttpStatus.CONFLICT, 'STUDENT_CODE_TAKEN', details);
  }

  /** Qulf ostida qayta oʻqiladi: orada kod olgan oʻquvchi oʻtkazib yuboriladi. */
  private async fill(
    ctx: AuditContext,
    tx: Transaction,
    p: { teacherId: string; groupId: string; studentIds: readonly string[] },
  ): Promise<number> {
    await lockCodes(tx, p.teacherId, p.studentIds);
    const free = await freeCodes(tx, { ...p, today: this.clock.today() });
    let given = 0;
    for (const [studentId, code] of free) {
      // 999 ta kod ham band — oʻquvchi kodsiz qoʻshiladi, qoʻshish toʻxtamaydi
      if (code === null) continue;
      await tx.insert(teacherStudentCodes).values({ teacherId: p.teacherId, studentId, code });
      await this.record(ctx, tx, { teacherId: p.teacherId, studentId, before: null, code });
      given += 1;
    }
    return given;
  }

  private record(
    ctx: AuditContext,
    tx: Transaction,
    c: { teacherId: string; studentId: string; before: number | null; code: number },
  ): Promise<void> {
    const { teacherId } = c;
    return this.audit.record(
      ctx,
      {
        action: 'student.teacher_code_set',
        entity: 'student',
        entityId: c.studentId,
        before: { code: c.before, teacherId },
        after: { code: c.code, teacherId },
      },
      tx,
    );
  }
}

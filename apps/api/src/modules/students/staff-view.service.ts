import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import type { StaffViewKind, StaffViewRequest, StaffViewResult } from '@lg/contracts';
import { type Database, guardians, studentGuardians, students } from '@lg/db';
import type { Clock } from '@lg/domain';
import { and, asc, eq, isNotNull } from 'drizzle-orm';
import { AuditService } from '../../common/audit/audit.service.js';
import type { AuditContext } from '../../common/audit/audit.service.js';
import { CLOCK_TOKEN } from '../../common/clock/clock.tokens.js';
import { DB_TOKEN } from '../../common/db/db.tokens.js';
import { AppException } from '../../common/errors/app.exception.js';
import {
  StaffUsers,
  TokensService,
  toAuthUser,
  VIEW_AS_ROLES,
  VIEW_TTL_S,
  type RequestUser,
} from '../auth/index.js';

/**
 * Ko'rish rejimi (Sanjar, 2026-12-18): ega/admin o'quvchi yoki ota-ona ilovasini AYNAN ular
 * ko'radigandek ochadi. Ko'rilayotgan foydalanuvchi nomidan qisqa muddatli (30 daq) token
 * beriladi — shu sababli barcha API javoblari o'sha foydalanuvchining haqiqiy scope'i bilan
 * hisoblanadi; yozuvchi so'rovlarni `AccessTokenGuard` 403 bilan rad etadi. Har ochilish auditda.
 */
@Injectable()
export class StaffViewService {
  constructor(
    @Inject(DB_TOKEN) private readonly db: Database,
    @Inject(CLOCK_TOKEN) private readonly clock: Clock,
    @Inject(StaffUsers) private readonly users: StaffUsers,
    @Inject(TokensService) private readonly tokens: TokensService,
    @Inject(AuditService) private readonly audit: AuditService,
  ) {}

  async open(
    ctx: AuditContext,
    actor: RequestUser,
    req: StaffViewRequest & { studentId: string },
  ): Promise<StaffViewResult> {
    const { studentId, view, guardianId } = req;
    if (actor.viewAs || !VIEW_AS_ROLES.has(actor.role))
      throw new AppException(HttpStatus.FORBIDDEN, 'FORBIDDEN');
    const target = await this.target(studentId, view, guardianId);
    const staff = await this.users.byId(actor.id);
    const viewed = await this.users.byId(target.userId);
    if (!staff || !viewed || viewed.status !== 'active' || !viewed.roles.includes(view))
      throw new AppException(HttpStatus.CONFLICT, 'VIEW_NOT_LINKED');
    const accessToken = await this.tokens.signView({
      sub: viewed.id,
      role: view,
      pv: viewed.permissionsVersion,
      actor: { id: staff.id, role: actor.role, pv: staff.permissionsVersion },
    });
    const expiresAt = new Date(this.clock.now().getTime() + VIEW_TTL_S * 1000).toISOString();
    await this.audit.record(ctx, {
      action: 'student.staff_view',
      entity: 'student',
      entityId: studentId,
      after: { view, viewedUserId: viewed.id, viewedName: target.name, expiresAt },
    });
    return { accessToken, expiresAt, view, name: target.name, user: toAuthUser(viewed, view) };
  }

  /** O'quvchi (yoki ota-ona) → ulangan foydalanuvchi; ulanmagan bo'lsa — 409. */
  private async target(
    studentId: string,
    view: StaffViewKind,
    guardianId?: string,
  ): Promise<{ userId: string; name: string }> {
    const [s] = await this.db.select().from(students).where(eq(students.id, studentId));
    if (!s) throw new AppException(HttpStatus.NOT_FOUND, 'NOT_FOUND');
    if (view === 'student') {
      if (!s.userId) throw new AppException(HttpStatus.CONFLICT, 'VIEW_NOT_LINKED');
      return { userId: s.userId, name: s.fullName };
    }
    const [g] = await this.db
      .select({ userId: guardians.userId, name: guardians.fullName })
      .from(studentGuardians)
      .innerJoin(guardians, eq(guardians.id, studentGuardians.guardianId))
      .where(
        and(
          eq(studentGuardians.studentId, studentId),
          isNotNull(guardians.userId),
          guardianId ? eq(guardians.id, guardianId) : undefined,
        ),
      )
      .orderBy(asc(guardians.createdAt))
      .limit(1);
    if (!g?.userId) throw new AppException(HttpStatus.CONFLICT, 'VIEW_NOT_LINKED');
    return { userId: g.userId, name: g.name };
  }
}

import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import {
  type AbsenceNoticeItem,
  type AbsenceNoticeStatus,
  type CreateAbsenceNoticeRequest,
  DEFAULT_BRANCH_ID,
  type ListAbsenceNoticesQuery,
} from '@lg/contracts';
import { type Database, guardians, studentGuardians } from '@lg/db';
import { and, eq } from 'drizzle-orm';
import { DB_TOKEN } from '../../common/db/db.tokens.js';
import { AppException } from '../../common/errors/app.exception.js';
import type { RequestUser } from '../auth/index.js';
import { StudentScopeService } from '../students/index.js';
import { AbsenceNoticesRepository } from './absence-notices.repository.js';

@Injectable()
export class AbsenceNoticesService {
  constructor(
    @Inject(AbsenceNoticesRepository) private readonly repo: AbsenceNoticesRepository,
    @Inject(DB_TOKEN) private readonly db: Database,
    @Inject(StudentScopeService) private readonly studentScope: StudentScopeService,
  ) {}

  private async isParentOf(guardianUserId: string, studentId: string): Promise<boolean> {
    const [row] = await this.db
      .select({ id: studentGuardians.studentId })
      .from(studentGuardians)
      .innerJoin(guardians, eq(guardians.id, studentGuardians.guardianId))
      .where(and(eq(guardians.userId, guardianUserId), eq(studentGuardians.studentId, studentId)));
    return Boolean(row);
  }

  /** Javob shakli — ro'yxat bilan bir xil (o'quvchi va ota-ona ismi bilan). */
  private async item(id: string): Promise<AbsenceNoticeItem> {
    const [r] = await this.repo.list({ branchId: DEFAULT_BRANCH_ID, id, limit: 1, offset: 0 });
    if (!r) throw new AppException(HttpStatus.NOT_FOUND, 'NOT_FOUND');
    return toItem(r);
  }

  /** Oldindan sababli yo'qlik xabarini berish (FR-ATT-7) */
  async createNotice(
    actor: RequestUser,
    dto: CreateAbsenceNoticeRequest,
  ): Promise<AbsenceNoticeItem> {
    if (actor.role === 'guardian') {
      const allowed = await this.isParentOf(actor.id, dto.studentId);
      if (!allowed) {
        throw new AppException(HttpStatus.FORBIDDEN, 'FORBIDDEN');
      }
    }
    const row = await this.repo.create({
      branchId: DEFAULT_BRANCH_ID,
      studentId: dto.studentId,
      guardianUserId: actor.id,
      date: dto.date,
      reason: dto.reason,
    });
    return this.item(row.id);
  }

  /** Sababli xabarlar ro'yxati; ota-ona — faqat o'zi yuborganlari. */
  async listNotices(
    actor: RequestUser,
    query: ListAbsenceNoticesQuery,
  ): Promise<{ items: AbsenceNoticeItem[] }> {
    const rows = await this.repo.list({
      branchId: DEFAULT_BRANCH_ID,
      studentId: query.studentId,
      date: query.date,
      status: query.status,
      guardianUserId: actor.role === 'guardian' ? actor.id : undefined,
      limit: query.limit,
      offset: query.offset,
    });
    return { items: rows.map(toItem) };
  }

  /** Holat (Ustoz / Admin): ustoz — faqat o'z o'quvchisi (scope'dan tashqari — 404). */
  async updateStatus(
    actor: RequestUser,
    id: string,
    status: AbsenceNoticeStatus,
  ): Promise<AbsenceNoticeItem> {
    if (actor.role === 'guardian') {
      throw new AppException(HttpStatus.FORBIDDEN, 'FORBIDDEN');
    }
    const notice = await this.repo.findById(id);
    if (!notice) throw new AppException(HttpStatus.NOT_FOUND, 'NOT_FOUND');
    await this.studentScope.assertVisible(actor, notice.studentId);
    await this.repo.updateStatus(id, status);
    return this.item(id);
  }
}

type ListRow = Awaited<ReturnType<AbsenceNoticesRepository['list']>>[number];

const toItem = (r: ListRow): AbsenceNoticeItem => ({
  id: r.notice.id,
  branchId: r.notice.branchId,
  studentId: r.notice.studentId,
  studentName: r.studentName,
  guardianUserId: r.notice.guardianUserId,
  guardianName: r.guardianName,
  date: r.notice.date,
  reason: r.notice.reason,
  status: r.notice.status,
  createdAt: r.notice.createdAt.toISOString(),
  updatedAt: r.notice.updatedAt.toISOString(),
});

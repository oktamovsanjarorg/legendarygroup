import type {
  AuditLogItem,
  ListAuditLogsQuery,
  StaffActivityItem,
  SuspiciousActivityItem,
} from '@lg/contracts';
import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import type { RequestUser } from '../auth/index.js';
import { mapAuditLogRow, mapStaffStats, mapSuspiciousRow } from './audit-log.mappers.js';
import { AuditLogRepository } from './audit-log.repository.js';
import { AuditSubjects } from './audit-subjects.service.js';

@Injectable()
export class AuditLogService {
  constructor(
    @Inject(AuditLogRepository) private readonly repo: AuditLogRepository,
    @Inject(AuditSubjects) private readonly subjects: AuditSubjects,
  ) {}

  async listAuditLogs(_actor: RequestUser, query: ListAuditLogsQuery): Promise<AuditLogItem[]> {
    const rows = await this.repo.findAuditLogs({
      actorId: query.actorId,
      action: query.action,
      entity: query.entity,
      hideLogins: query.hideLogins === '1',
      from: query.from,
      to: query.to,
      limit: query.limit,
      offset: query.offset,
    });
    return this.subjects.attach(rows.map(mapAuditLogRow));
  }

  async getAuditLog(_actor: RequestUser, id: string): Promise<AuditLogItem> {
    const row = await this.repo.findAuditLog(id);
    if (!row) throw new NotFoundException();
    const item = mapAuditLogRow(row);
    const [found = item] = await this.subjects.attach([item]);
    return found;
  }

  async listSuspiciousActivities(
    _actor: RequestUser,
    limit = 50,
  ): Promise<SuspiciousActivityItem[]> {
    const rows = await this.repo.findSuspiciousLogs(limit);
    return rows.map(mapSuspiciousRow);
  }

  async getStaffActivity(_actor: RequestUser, period?: string): Promise<StaffActivityItem[]> {
    const rows = await this.repo.getStaffActivity(period);
    return rows.map(mapStaffStats);
  }
}

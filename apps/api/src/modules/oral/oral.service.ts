import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import type {
  CreateOralCheckInput,
  OralCheckDetail,
  OralChecksResponse,
  OralMarkInput,
  OralResultItem,
  UpdateOralCheckInput,
} from '@lg/contracts';
import type { Clock } from '@lg/domain';
import { type AuditContext, AuditService } from '../../common/audit/audit.service.js';
import { CLOCK_TOKEN } from '../../common/clock/clock.tokens.js';
import { AppException } from '../../common/errors/app.exception.js';
import type { RequestUser } from '../auth/index.js';
import { GroupScopeService } from '../org/index.js';
import { assertWindow, canWrite } from './oral-window.js';
import { OralArchive } from './oral.archive.js';
import { type OralMarkRecord, OralRepository } from './oral.repository.js';

const notFound = () => new AppException(HttpStatus.NOT_FOUND, 'NOT_FOUND');

const toRecords = (marks: readonly OralMarkInput[]): OralMarkRecord[] =>
  marks.map((m) => ({ studentId: m.studentId, passed: m.passed, note: m.note || null }));

/**
 * T-319 «Savol-javob» (BR-48). Ko'rish va yozish — guruh scope'i (Director/Admin — hammasi,
 * Ustoz — o'z guruhlari; begona — 404). Vaqt oynasi — `canWriteOral`. Belgi — faqat sanada
 * guruhda bo'lgan o'quvchiga (BR-32 kabi). Ota-onaga alohida xabar yo'q: haftalik/oylik xulosada.
 */
@Injectable()
export class OralService {
  constructor(
    @Inject(OralRepository) private readonly repo: OralRepository,
    @Inject(GroupScopeService) private readonly groupScope: GroupScopeService,
    @Inject(AuditService) private readonly audit: AuditService,
    @Inject(CLOCK_TOKEN) private readonly clock: Clock,
    @Inject(OralArchive) private readonly archived: OralArchive,
  ) {}

  async list(user: RequestUser, groupId: string): Promise<OralChecksResponse> {
    await this.groupScope.assertVisible(user, groupId);
    return { items: await this.repo.list(groupId) };
  }

  /** Yangi savol-javob uchun ro'yxat: hali saqlanmagan, `id` yo'q. */
  async roster(user: RequestUser, groupId: string, date: string) {
    await this.groupScope.assertVisible(user, groupId);
    const rows = await this.repo.roster(groupId, date);
    return {
      editable: canWrite(user, date, this.clock.now()),
      roster: rows.map((r) => ({ ...r, passed: null, note: null })),
    };
  }

  async get(user: RequestUser, id: string): Promise<OralCheckDetail> {
    const check = await this.repo.check(id);
    if (!check) throw notFound();
    await this.groupScope.assertVisible(user, check.groupId);
    const [rows, marks] = await Promise.all([
      this.repo.roster(check.groupId, check.date),
      this.repo.marks(id),
    ]);
    const byId = new Map(marks.map((m) => [m.studentId, m]));
    const roster = rows.map((r) => ({
      ...r,
      passed: byId.get(r.studentId)?.passed ?? null,
      note: byId.get(r.studentId)?.note ?? null,
    }));
    const passed = marks.filter((m) => m.passed).length;
    return {
      ...check,
      passed,
      failed: marks.length - passed,
      students: rows.length,
      editable: canWrite(user, check.date, this.clock.now()),
      roster,
    };
  }

  async create(
    user: RequestUser,
    input: CreateOralCheckInput,
    ctx: AuditContext,
  ): Promise<OralCheckDetail> {
    await this.groupScope.assertVisible(user, input.groupId);
    const group = await this.repo.group(input.groupId);
    if (!group) throw notFound();
    assertWindow(user, input.date, this.clock.now());
    await this.assertEnrolled(input.groupId, input.date, input.marks);
    const id = await this.repo.transaction(async (tx) => {
      const newId = await this.repo.insert(tx, {
        branchId: group.branchId,
        groupId: group.id,
        topic: input.topic,
        date: input.date,
        createdBy: user.id,
      });
      await this.repo.replaceMarks(tx, newId, toRecords(input.marks));
      await this.audit.record(
        ctx,
        { action: 'oral.write', entity: 'oral_check', entityId: newId, after: this.snap(input) },
        tx,
      );
      return newId;
    });
    return this.get(user, id);
  }

  async update(
    user: RequestUser,
    id: string,
    input: UpdateOralCheckInput,
    ctx: AuditContext,
  ): Promise<OralCheckDetail> {
    const check = await this.repo.check(id);
    if (!check) throw notFound();
    await this.groupScope.assertVisible(user, check.groupId);
    assertWindow(user, check.date, this.clock.now());
    assertWindow(user, input.date, this.clock.now());
    await this.assertEnrolled(check.groupId, input.date, input.marks);
    const before = { topic: check.topic, date: check.date, marks: await this.repo.marks(id) };
    await this.repo.transaction(async (tx) => {
      await this.repo.update(tx, id, { topic: input.topic, date: input.date });
      await this.repo.replaceMarks(tx, id, toRecords(input.marks));
      await this.audit.record(
        ctx,
        {
          action: 'oral.write',
          entity: 'oral_check',
          entityId: id,
          before,
          after: this.snap(input),
        },
        tx,
      );
    });
    return this.get(user, id);
  }

  async remove(user: RequestUser, id: string, ctx: AuditContext): Promise<void> {
    const check = await this.repo.check(id);
    if (!check) throw notFound();
    await this.groupScope.assertVisible(user, check.groupId);
    assertWindow(user, check.date, this.clock.now());
    const before = { topic: check.topic, date: check.date, marks: await this.repo.marks(id) };
    await this.repo.transaction(async (tx) => {
      const rows = await this.repo.rows(tx, id);
      if (!rows) throw notFound();
      await this.archived.put(tx, ctx.actorId, rows, check.groupName);
      await this.repo.remove(tx, id);
      await this.audit.record(
        ctx,
        { action: 'oral.delete', entity: 'oral_check', entityId: id, before },
        tx,
      );
    });
  }

  /**
   * O'quvchining natijalari (progress ekrani uchun, guruh bo'yicha). Scope'ni chaqiruvchi
   * tekshiradi (`ProgressService` — `StudentScope`).
   */
  resultsOf(studentId: string, groupId: string): Promise<OralResultItem[]> {
    return this.repo.studentResults(studentId, [groupId]);
  }

  private async assertEnrolled(groupId: string, date: string, marks: readonly OralMarkInput[]) {
    const ids = new Set(marks.map((m) => m.studentId));
    if (ids.size !== marks.length)
      throw new AppException(HttpStatus.BAD_REQUEST, 'DUPLICATE_STUDENT');
    if (ids.size === 0) return;
    const roster = new Set((await this.repo.roster(groupId, date)).map((r) => r.studentId));
    if ([...ids].some((x) => !roster.has(x)))
      throw new AppException(HttpStatus.BAD_REQUEST, 'STUDENT_NOT_ENROLLED');
  }

  private snap(input: UpdateOralCheckInput | CreateOralCheckInput) {
    return { topic: input.topic, date: input.date, marks: toRecords(input.marks) };
  }
}

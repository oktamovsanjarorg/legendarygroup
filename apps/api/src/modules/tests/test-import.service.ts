import type { ExcelImportConfirmRequest, ImportPreviewResponse, TestTargets } from '@lg/contracts';
import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import type { RequestUser } from '../auth/index.js';
import { ExcelDraftService } from './excel/excel-draft.service.js';
import { cover } from './excel/assign-groups.js';
import { NameMemoryService } from './excel/name-memory.service.js';
import type { AuditContext } from '../../common/audit/audit.service.js';
import { fileProblem } from './excel/file-problem.js';
import { gridsOf } from './score-file/read.js';
import { type TestAccess, TestAccessService } from './test-access.service.js';
import { TestImportReader } from './test-import.reader.js';
import { TestTargetsRepository } from './test-targets.repository.js';
import { TestsRepository } from './tests.repository.js';
import { TestsService } from './tests.service.js';

const groupsOf = (a: TestAccess): string[] => a.visible.flatMap((t) => t.groupId ?? []);

/** FR-GRD-4: qogʻoz test ballari Excel fayldan — koʻrib chiqish va tasdiqlash. */
@Injectable()
export class TestImportService {
  constructor(
    @Inject(TestsRepository) private readonly repo: TestsRepository,
    @Inject(TestsService) private readonly tests: TestsService,
    @Inject(TestAccessService) private readonly access: TestAccessService,
    @Inject(TestTargetsRepository) private readonly targets: TestTargetsRepository,
    @Inject(TestImportReader) private readonly reader: TestImportReader,
    @Inject(ExcelDraftService) private readonly drafts: ExcelDraftService,
    @Inject(NameMemoryService) private readonly memory: NameMemoryService,
  ) {}

  async preview(
    actor: RequestUser,
    testId: string,
    buffer: Buffer,
  ): Promise<ImportPreviewResponse> {
    const access = await this.open(actor, testId);
    const { test } = access;
    const grids = await fileProblem(() => gridsOf(buffer));
    const { preview, file } = await this.reader.read(actor, access, grids);
    if (!file.questions || !(await this.drafts.canHold(test))) return preview;
    const importId = await this.drafts.open(actor, { grids, fileName: test.title, into: test.id });
    return { ...preview, importId };
  }

  /** Hammasi yoki hech biri (BR-35); `addToTest` — xodim tasdiqlagan oʻquvchi avval oluvchilarga qoʻshiladi. */
  async confirm(
    actor: RequestUser,
    testId: string,
    req: ExcelImportConfirmRequest,
    ctx: AuditContext,
  ): Promise<void> {
    const access = await this.open(actor, testId);
    const ids = req.results.map((r) => r.studentId);
    if (new Set(ids).size < ids.length)
      throw new BadRequestException({ code: 'DUPLICATE_STUDENT' });
    const asked = req.results.filter((r) => r.addToTest).map((r) => r.studentId);
    const { next, added } = await this.withAdded(actor, access, asked);
    await this.tests.assertResults(access, req.results, added);
    const payload = req.results.map((r) => ({
      testId,
      studentId: r.studentId,
      score: r.score,
      sectionScores: r.sectionScores ?? [],
    }));
    await this.repo.transaction(async (tx) => {
      if (next) await this.targets.replace(tx, testId, next);
      await this.repo.upsertResultsBatch(payload, tx);
      const answers = req.results.flatMap((r) =>
        r.remember ? [{ file: r.remember, studentId: r.studentId }] : [],
      );
      const groupIds = next?.groupIds ?? groupsOf(access);
      await this.memory.remember(tx, { actor, groupIds }, answers, ctx);
    });
    await this.repo.recordImport({
      branchId: access.test.branchId,
      kind: 'test_results',
      mapping: { testId, importedCount: payload.length, addedCount: added.length },
      status: 'completed',
      report: { importedStudentsCount: payload.length },
      createdBy: actor.id,
    });
  }

  private async open(actor: RequestUser, testId: string): Promise<TestAccess> {
    const access = await this.access.load(actor, testId);
    if (access.test.status === 'published')
      throw new BadRequestException({ code: 'TEST_ALREADY_PUBLISHED' });
    return access;
  }

  /**
   * Testda yoʻq oʻquvchi guruhi bilan qoʻshiladi (ustoz — faqat oʻz guruhi, begonasi 404). Guruhsizini alohida
   * qoʻshish: Direktor/Administrator yoki testni oʻzi yaratgan ustoz (Q-62).
   */
  private async withAdded(
    actor: RequestUser,
    access: TestAccess,
    asked: readonly string[],
  ): Promise<{ next: TestTargets | null; added: string[] }> {
    if (asked.length === 0) return { next: null, added: [] };
    const { people } = await this.reader.people(actor, access.test);
    const groupsById = new Map(people.all.filter((s) => !s.archived).map((s) => [s.id, s.groups]));
    // Arxivdagi va begona oʻquvchi guruhi orqali ham qoʻshilmaydi.
    if (asked.some((id) => !groupsById.has(id))) throw new NotFoundException({ code: 'NOT_FOUND' });
    const old = groupsOf(access);
    const { groupIds, of } = cover(asked, { groupsOf: groupsById, base: old });
    const alone = access.limit === undefined || access.test.createdBy === actor.id;
    const added = asked.filter((id) => of.has(id) || alone);
    const studentIds = access.visible.flatMap((t) => t.studentId ?? []);
    const next = await this.access.resolveTargets(
      actor,
      { groupIds, studentIds: [...studentIds, ...added.filter((id) => !of.has(id))] },
      access,
    );
    return { next, added };
  }
}

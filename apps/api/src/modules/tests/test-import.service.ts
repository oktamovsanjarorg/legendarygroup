import type { ExcelImportConfirmRequest, ImportPreviewResponse, TestTargets } from '@lg/contracts';
import { exactMaxScore } from '@lg/domain';
import { BadRequestException, Inject, Injectable } from '@nestjs/common';
import type { RequestUser } from '../auth/index.js';
import { TeacherCodesService } from '../students/index.js';
import { ExcelDraftService } from './excel/excel-draft.service.js';
import { ImportDirectoryService } from './excel/import-directory.service.js';
import { NameMemoryService } from './excel/name-memory.service.js';
import type { AuditContext } from '../../common/audit/audit.service.js';
import { ImportStudentsRepository } from './import-students.repository.js';
import { fileProblem } from './excel/file-problem.js';
import { gridsOf, readGrids } from './score-file/read.js';
import { type TestAccess, TestAccessService } from './test-access.service.js';
import { buildPreview, knownStudents } from './test-import.logic.js';
import { TestRosterService } from './test-roster.service.js';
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
    @Inject(TestRosterService) private readonly roster: TestRosterService,
    @Inject(TestTargetsRepository) private readonly targets: TestTargetsRepository,
    @Inject(ImportStudentsRepository) private readonly directory: ImportStudentsRepository,
    @Inject(TeacherCodesService) private readonly codes: TeacherCodesService,
    @Inject(ImportDirectoryService) private readonly students: ImportDirectoryService,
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
    const [list, all, codes] = await Promise.all([
      this.roster.withCodes(access),
      this.students.load(actor, test),
      this.directory.codeOwners(test).then((ids) => this.codes.codesOfTeachers(ids)),
    ]);
    const general = new Map(all.map((s) => [s.id, s.code]));
    const codesOf = (id: string, shown: number) => [
      ...new Set([shown, general.get(id) ?? shown, ...(codes.get(id) ?? [])]),
    ];
    const students = list.map(({ id, fullName, code }) => ({
      id,
      fullName,
      code,
      codes: codesOf(id, code),
    }));
    const inTest = new Set(list.map((s) => s.id));
    const canAdd = this.canAdd(actor, access);
    const outside = all
      .filter((s) => !inTest.has(s.id))
      .map((s) => ({
        ...s,
        codes: codesOf(s.id, s.code),
        groups: s.groups.filter((g) => !g.ofTest).map((g) => g.name),
        canAdd: canAdd && !s.archived,
      }));
    const known = knownStudents([...students, ...outside]);
    const sections = test.sections.map((s) => s.name);
    const grids = await fileProblem(() => gridsOf(buffer));
    const file = await fileProblem(() => readGrids(grids, { sections, title: test.title, known }));
    const remembered = await this.memory.recall({ actor, groupIds: groupsOf(access) });
    const preview = buildPreview(
      file,
      { date: test.date, maxScore: exactMaxScore(test), sections: test.sections, remembered },
      students,
      outside,
    );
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
    const added = this.canAdd(actor, access)
      ? req.results.filter((r) => r.addToTest).map((r) => r.studentId)
      : [];
    const next = added.length > 0 ? await this.withAdded(actor, access, added) : null;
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
      await this.memory.remember(tx, { actor, groupIds: groupsOf(access) }, answers, ctx);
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

  /** Alohida oʻquvchini testga qoʻshish: Direktor/Administrator yoki testni oʻzi yaratgan ustoz (Q-62). */
  private canAdd(actor: RequestUser, access: TestAccess): boolean {
    return access.limit === undefined || access.test.createdBy === actor.id;
  }

  /** Ruxsat (oʻz oʻquvchisi, arxivda emas) — `resolveTargets` da; begona boʻlsa 404. */
  private withAdded(
    actor: RequestUser,
    access: TestAccess,
    added: readonly string[],
  ): Promise<TestTargets> {
    const groupIds = access.visible.flatMap((t) => t.groupId ?? []);
    const studentIds = access.visible.flatMap((t) => t.studentId ?? []);
    return this.access.resolveTargets(
      actor,
      { groupIds, studentIds: [...studentIds, ...added] },
      access,
    );
  }
}

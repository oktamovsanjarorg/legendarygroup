import type {
  CreateTestRequest,
  ExcelImportConfirmRequest,
  ImportPreviewResponse,
  RecordTestResultsRequest,
  TestDetailResponse,
  TestItem,
  TestListItem,
  TestResultItem,
  TestSectionScore,
  UpdateTestRequest,
} from '@lg/contracts';
import type { TestRow } from '@lg/db';
import {
  calculatePercentage,
  exactMaxScore,
  validateSectionScores,
  validateTestScore,
} from '@lg/domain';
import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { RequestUser } from '../auth/index.js';
import { GroupScopeService } from '../org/index.js';
import { StudentScopeService, TeacherCodesService } from '../students/index.js';
import { ExcelTestService } from './excel-test.service.js';
import { type TestAccess, TestAccessService } from './test-access.service.js';
import { TestPublishService } from './test-publish.service.js';
import { TestsRepository } from './tests.repository.js';

@Injectable()
export class TestsService {
  constructor(
    @Inject(TestsRepository) private readonly repo: TestsRepository,
    @Inject(ExcelTestService) private readonly excelService: ExcelTestService,
    @Inject(StudentScopeService) private readonly scopeService: StudentScopeService,
    @Inject(GroupScopeService) private readonly groupScope: GroupScopeService,
    @Inject(TestAccessService) private readonly access: TestAccessService,
    @Inject(TestPublishService) private readonly results: TestPublishService,
    @Inject(TeacherCodesService) private readonly teacherCodes: TeacherCodesService,
  ) {}

  async createTest(
    actor: RequestUser,
    branchId: string,
    req: CreateTestRequest,
  ): Promise<TestItem> {
    await this.groupScope.assertVisible(actor, req.groupId);
    const row = await this.repo.transaction((tx) =>
      this.repo.createTest(
        tx,
        {
          branchId,
          title: req.title,
          date: req.date,
          maxScore: req.maxScore,
          sections: req.sections ?? [],
          status: 'draft',
          createdBy: actor.id,
        },
        { groupIds: [req.groupId], studentIds: [] },
      ),
    );
    if (!row) throw new Error('TEST_CREATE_FAILED');
    return this.mapTestRow(row);
  }

  async updateTest(actor: RequestUser, id: string, req: UpdateTestRequest): Promise<TestItem> {
    const { test: existing } = await this.access.load(actor, id);
    if (existing.status === 'published') {
      throw new BadRequestException({ code: 'TEST_ALREADY_PUBLISHED' });
    }
    // Ball shkalasi natijalar kiritilgach o'zgarmaydi — eski ballar yangi maks.dan oshib qoladi.
    const scale = req.maxScore !== undefined || req.sections !== undefined;
    if (scale && (await this.repo.findTestResultsWithStudents(id)).length > 0) {
      throw new ConflictException({ code: 'TEST_HAS_RESULTS' });
    }

    const updated = await this.repo.updateTest(id, {
      title: req.title,
      date: req.date,
      maxScore: req.maxScore,
      sections: req.sections,
    });
    if (!updated) throw new NotFoundException({ code: 'TEST_NOT_FOUND' });
    return this.mapTestRow(updated);
  }

  async getTest(actor: RequestUser, id: string): Promise<TestDetailResponse> {
    const { test, limit } = await this.access.load(actor, id);

    const results = await this.repo.findTestResultsWithStudents(id, limit);
    const mappedResults: TestResultItem[] = results.map((r) => ({
      id: r.id,
      testId: r.testId,
      studentId: r.studentId,
      studentName: r.studentName,
      studentCode: r.studentCode,
      score: r.score,
      percentage: calculatePercentage(r.score, exactMaxScore(test)),
      sectionScores: (r.sectionScores as TestSectionScore[]) ?? [],
      version: r.version,
      createdAt: r.createdAt.toISOString(),
      updatedAt: r.updatedAt.toISOString(),
    }));

    return {
      ...this.mapTestRow(test),
      results: mappedResults,
    };
  }

  async listGroupTests(actor: RequestUser, groupId: string): Promise<TestListItem[]> {
    await this.groupScope.assertVisible(actor, groupId);
    const rows = await this.repo.findTestsByGroupId(groupId);
    return rows.map((r) => ({ ...this.mapTestRow(r), resultsCount: r.resultsCount }));
  }

  async recordResults(
    actor: RequestUser,
    testId: string,
    req: RecordTestResultsRequest,
  ): Promise<void> {
    const access = await this.access.load(actor, testId);
    const { test } = access;
    if (test.status === 'published') {
      throw new BadRequestException({ code: 'TEST_ALREADY_PUBLISHED' });
    }

    await this.assertResults(access, req.results);

    const payload = req.results.map((r) => ({
      testId,
      studentId: r.studentId,
      score: r.score,
      sectionScores: r.sectionScores ?? [],
      clientMutationId: req.clientMutationId,
    }));

    await this.repo.upsertResultsBatch(payload);
  }

  /** «Natijani yuborish»: oddiy test — bir marta; onlayn test — yangi natija boʻlsa yana (kech topshirganlar). */
  async publishTest(actor: RequestUser, testId: string): Promise<TestItem> {
    const { test } = await this.access.load(actor, testId);
    if (test.status === 'published' && !(await this.results.hasUnsent(test)))
      return this.mapTestRow(test);
    if (!(await this.results.hasAny(testId)))
      throw new BadRequestException({ code: 'TEST_NO_RESULTS' });
    return this.mapTestRow(await this.results.publish(test));
  }

  async getTemplate(actor: RequestUser, testId: string): Promise<Buffer> {
    const access = await this.access.load(actor, testId);
    const { test } = access;
    const students = await this.candidates(access);
    return this.excelService.generateTemplate({
      testTitle: test.title,
      maxScore: exactMaxScore(test),
      sections: test.sections,
      students,
    });
  }

  async previewImport(
    actor: RequestUser,
    testId: string,
    buffer: Buffer,
  ): Promise<ImportPreviewResponse> {
    const access = await this.access.load(actor, testId);
    const { test } = access;
    if (test.status === 'published') {
      throw new BadRequestException({ code: 'TEST_ALREADY_PUBLISHED' });
    }

    const students = await this.candidates(access);
    return this.excelService.parseExcelResults(
      buffer,
      { maxScore: exactMaxScore(test), sections: test.sections },
      students,
    );
  }

  async confirmImport(
    actor: RequestUser,
    testId: string,
    req: ExcelImportConfirmRequest,
  ): Promise<void> {
    const access = await this.access.load(actor, testId);
    const { test } = access;
    if (test.status === 'published') {
      throw new BadRequestException({ code: 'TEST_ALREADY_PUBLISHED' });
    }

    await this.assertResults(access, req.results);

    const payload = req.results.map((r) => ({
      testId,
      studentId: r.studentId,
      score: r.score,
      sectionScores: r.sectionScores ?? [],
    }));

    await this.repo.upsertResultsBatch(payload);

    await this.repo.recordImport({
      branchId: test.branchId,
      kind: 'test_results',
      mapping: { testId, importedCount: req.results.length },
      status: 'completed',
      report: { importedStudentsCount: req.results.length },
      createdBy: actor.id,
    });
  }

  async getStudentTestHistory(actor: RequestUser, studentId: string): Promise<TestResultItem[]> {
    // Har rol uchun scope (T-505): ustoz — faqat o'z guruhidagi, ota-ona — o'z farzandi.
    await this.scopeService.assertVisible(actor, studentId);

    const rows = await this.repo.findStudentTestHistory(studentId);
    return rows.map((r) => ({
      id: r.id,
      testId: r.testId,
      studentId: r.studentId,
      score: r.score,
      percentage: calculatePercentage(r.score, r.maxScore),
      sectionScores: (r.sectionScores as TestSectionScore[]) ?? [],
      version: r.version,
      createdAt: r.createdAt.toISOString(),
      updatedAt: r.updatedAt.toISOString(),
    }));
  }

  /**
   * Shablon va import uchun oʻquvchilar (T-128): kod — testni yaratgan ustozning oʻz kodi
   * (1–999), boʻlmasa umumiy raqam (10001+). Diapazonlar kesishmaydi.
   */
  private async candidates(access: TestAccess) {
    const list = await this.access.roster(access);
    const own = await this.teacherCodes.codesFor(
      access.test.createdBy,
      list.map((s) => s.id),
    );
    return list.map((s) => ({ ...s, code: own.get(s.id) ?? s.code }));
  }

  /** BR-34 ball chegarasi + faqat test kuni guruhda bo'lgan o'quvchilar (begona o'quvchiga ball yo'q). */
  private async assertResults(
    access: TestAccess,
    results: ReadonlyArray<{
      studentId: string;
      score: number;
      sectionScores?: TestSectionScore[];
    }>,
  ): Promise<void> {
    const { test } = access;
    const members = new Set((await this.access.roster(access)).map((x) => x.id));
    for (const item of results) {
      if (!members.has(item.studentId)) {
        throw new BadRequestException({ code: 'TEST_STUDENT_NOT_IN_GROUP' });
      }
      if (!validateTestScore(item.score, exactMaxScore(test))) {
        throw new BadRequestException({ code: 'TEST_SCORE_INVALID' });
      }
      if (!validateSectionScores(item.sectionScores ?? [], test.sections).valid) {
        throw new BadRequestException({ code: 'TEST_SECTION_SCORE_INVALID' });
      }
    }
  }

  private mapTestRow(row: TestRow): TestItem {
    return {
      id: row.id,
      branchId: row.branchId,
      groupId: row.groupId,
      title: row.title,
      date: row.date,
      maxScore: exactMaxScore(row),
      sections: row.sections ?? [],
      status: row.status,
      mode: row.mode,
      publishedAt: row.publishedAt ? new Date(row.publishedAt).toISOString() : null,
      createdBy: row.createdBy,
      createdAt: new Date(row.createdAt).toISOString(),
      updatedAt: new Date(row.updatedAt).toISOString(),
    };
  }
}

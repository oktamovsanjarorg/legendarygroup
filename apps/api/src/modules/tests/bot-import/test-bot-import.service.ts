import type {
  BotExcelRequest,
  BotExcelResult,
  ImportColumns,
  ImportPreviewResponse,
  TestImportTarget,
} from '@lg/contracts';
import type { TestRow } from '@lg/db';
import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import {
  type AuditContext,
  AuditService,
  SYSTEM_ACTOR,
} from '../../../common/audit/audit.service.js';
import { AppException } from '../../../common/errors/app.exception.js';
import type { RequestUser } from '../../auth/index.js';
import { FilesService } from '../../files/index.js';
import { GroupScopeService } from '../../org/index.js';
import { TestsRepository } from '../tests.repository.js';
import { TestsService } from '../tests.service.js';
import { TelegramFileClient } from './telegram-file.client.js';
import { TestImportsRepository } from './test-imports.repository.js';

const XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

/** B-04 (T-302, FR-GRD-4): Excel botga → MT-08. Faqat asosiy ustoz, faqat e'lon qilinmagan test. */
@Injectable()
export class TestBotImportService {
  constructor(
    @Inject(TestImportsRepository) private readonly repo: TestImportsRepository,
    @Inject(TestsRepository) private readonly tests: TestsRepository,
    @Inject(TestsService) private readonly testsService: TestsService,
    @Inject(GroupScopeService) private readonly groupScope: GroupScopeService,
    @Inject(FilesService) private readonly files: FilesService,
    @Inject(TelegramFileClient) private readonly telegram: TelegramFileClient,
    @Inject(AuditService) private readonly audit: AuditService,
  ) {}

  /** Bot: qaysi testlarga mumkin; `testId` bilan — fayl saqlanadi va import yozuvi yaratiladi. */
  async fromBot(req: BotExcelRequest): Promise<BotExcelResult> {
    const userId = await this.repo.userIdByTelegram(req.telegramId);
    const groups = userId ? await this.groupScope.mainGroupsOf(userId) : [];
    if (!userId || groups.length === 0) return { status: 'not_teacher' };
    const names = new Map(groups.map((g) => [g.id, g.name]));
    const drafts = await this.repo.draftTestsInGroups([...names.keys()]);
    if (drafts.length === 0) return { status: 'no_tests' };
    const testId = req.testId ?? (drafts.length === 1 ? drafts[0]?.id : undefined);
    if (!testId) {
      const tests = drafts.map((t) => ({
        id: t.id,
        title: t.title,
        date: t.date,
        groupName: names.get(t.groupId) ?? '',
      }));
      return { status: 'choose', tests };
    }
    const test = drafts.find((t) => t.id === testId);
    if (!test) throw new AppException(HttpStatus.NOT_FOUND, 'TEST_NOT_FOUND');
    return this.store(test, userId, req.telegramFileId);
  }

  private async store(
    test: TestRow,
    userId: string,
    telegramFileId: string,
  ): Promise<BotExcelResult> {
    const ctx: AuditContext = { ...SYSTEM_ACTOR, actorId: userId };
    const body = await this.telegram.download(telegramFileId);
    const file = await this.files.ingest(
      body,
      { purpose: 'test_import', declaredMime: XLSX, uploadedBy: userId },
      ctx,
    );
    const row = await this.repo.createPending({
      branchId: test.branchId,
      fileId: file.id,
      testId: test.id,
      createdBy: userId,
    });
    await this.audit.record(ctx, {
      action: 'test.import_upload',
      entity: 'test',
      entityId: test.id,
      after: { importId: row.id, via: 'bot' },
    });
    return { status: 'ready', importId: row.id, testTitle: test.title };
  }

  /** MT-08 deep link: faqat o'zi yuborgan import va hozir boshqara oladigan guruh. */
  async target(actor: RequestUser, importId: string): Promise<TestImportTarget> {
    const row = await this.repo.findImport(importId);
    const testId = (row?.mapping as { testId?: string } | undefined)?.testId;
    const test = testId ? await this.tests.findTestById(testId) : undefined;
    if (!row || row.createdBy !== actor.id || !test || !row.fileId) {
      throw new AppException(HttpStatus.NOT_FOUND, 'NOT_FOUND');
    }
    await this.groupScope.assertCanManage(actor, test.groupId);
    return { importId: row.id, testId: test.id, groupId: test.groupId };
  }

  /** MT-08: botga yuborilgan fayldan oldindan ko'rish (Mini App faylni qayta yuklamaydi). */
  async preview(
    actor: RequestUser,
    testId: string,
    req: { importId: string; columns?: ImportColumns | undefined },
  ): Promise<ImportPreviewResponse> {
    const { importId } = req;
    const target = await this.target(actor, importId);
    if (target.testId !== testId) throw new AppException(HttpStatus.NOT_FOUND, 'NOT_FOUND');
    const row = await this.repo.findImport(importId);
    const file = row?.fileId ? await this.files.readForDelivery(row.fileId) : null;
    if (!file) throw new AppException(HttpStatus.NOT_FOUND, 'NOT_FOUND');
    return this.testsService.previewImport(actor, testId, file.body, req.columns);
  }
}

import type {
  ConfirmExcelImportRequest,
  ExcelImportView,
  UpdateExcelImportRequest,
} from '@lg/contracts';
import { parseKey } from '@lg/domain';
import { BadRequestException, HttpStatus, Inject, Injectable } from '@nestjs/common';
import type { AuditContext } from '../../../common/audit/audit.service.js';
import { AppException } from '../../../common/errors/app.exception.js';
import type { RequestUser } from '../../auth/index.js';
import { gridsOf } from '../score-file/index.js';
import { TestAccessService } from '../test-access.service.js';
import { invalid } from '../test-key.service.js';
import { type ExcelDraft, ExcelDraftService } from './excel-draft.service.js';
import { type ExcelChoice, ExcelImportRepository } from './excel-import.repository.js';
import { ExcelSaveService } from './excel-save.service.js';
import { ExcelViewService } from './excel-view.service.js';
import { fileProblem } from './file-problem.js';

const MAX_VARIANTS = 6;

/**
 * T-586 (FR-GRD-4): Excel fayl → koʻrib chiqish → test. Bot ham, ilova ham shu xizmatdan foydalanadi. Hamma amal
 * `test.manage` va xodimning oʻz doirasida; saqlaguncha test ham, ball ham yozilmaydi.
 */
@Injectable()
export class ExcelImportService {
  constructor(
    @Inject(ExcelImportRepository) private readonly repo: ExcelImportRepository,
    @Inject(ExcelDraftService) private readonly drafts: ExcelDraftService,
    @Inject(ExcelViewService) private readonly views: ExcelViewService,
    @Inject(ExcelSaveService) private readonly saver: ExcelSaveService,
    @Inject(TestAccessService) private readonly access: TestAccessService,
  ) {}

  /** Fayl muammosi boʻlsa (`TEST_FILE_…`) qoralama ochilmaydi. */
  async upload(actor: RequestUser, buffer: Buffer, fileName: string): Promise<ExcelImportView> {
    const grids = await fileProblem(() => gridsOf(buffer));
    const id = await this.drafts.open(actor, { grids, fileName });
    try {
      return await this.views.get(actor, id);
    } catch (e) {
      if (e instanceof BadRequestException) await this.repo.discard(id);
      throw e;
    }
  }

  get(actor: RequestUser, id: string): Promise<ExcelImportView> {
    return this.views.get(actor, id);
  }

  async update(
    actor: RequestUser,
    id: string,
    req: UpdateExcelImportRequest,
  ): Promise<ExcelImportView> {
    const row = await this.drafts.own(actor, id);
    if (row.status !== 'pending')
      throw new AppException(HttpStatus.CONFLICT, 'EXCEL_IMPORT_CLOSED');
    if (req.groupIds)
      await this.access.resolveTargets(actor, { groupIds: req.groupIds, studentIds: [] });
    const { key: text, keyTestId, ...rest } = req;
    const draft = text || keyTestId ? await this.drafts.compute(actor, row) : null;
    const key = draft && (await this.keyFrom(actor, draft, { text, keyTestId }));
    const choice: ExcelChoice = { ...row.mapping.choice, ...rest, ...(key ? { key } : {}) };
    await this.repo.update(id, { mapping: { ...row.mapping, choice } });
    return this.views.get(actor, id);
  }

  confirm(
    actor: RequestUser,
    id: string,
    req: ConfirmExcelImportRequest,
    ctx: AuditContext,
  ): Promise<ExcelImportView> {
    return this.saver.save(actor, id, req.accept, ctx);
  }

  /** «Almashtirish»: yangi fayl oʻqilgach, eski qoralama yopiladi; ilovadagi test bogʻlanishi oʻtadi. */
  async replace(
    actor: RequestUser,
    id: string,
    file: { buffer: Buffer; fileName: string },
  ): Promise<ExcelImportView> {
    const old = await this.drafts.own(actor, id);
    if (old.status !== 'pending')
      throw new AppException(HttpStatus.CONFLICT, 'EXCEL_IMPORT_CLOSED');
    const into = old.mapping.intoTestId;
    const grids = await fileProblem(() => gridsOf(file.buffer));
    const next = await this.drafts.open(actor, {
      grids,
      fileName: file.fileName,
      ...(into ? { into } : {}),
    });
    let view: ExcelImportView;
    try {
      view = await this.views.get(actor, next);
    } catch (e) {
      if (e instanceof BadRequestException) await this.repo.discard(next);
      throw e;
    }
    if (next !== id) await this.cancel(actor, id);
    return view;
  }

  /** Bekor qilingan fayl jadvali saqlanmaydi. */
  async cancel(actor: RequestUser, id: string): Promise<void> {
    const row = await this.drafts.own(actor, id);
    if (row.status !== 'pending') return;
    await this.repo.update(id, {
      status: 'cancelled',
      mapping: { ...row.mapping, grids: [], choice: {} },
    });
  }

  private async keyFrom(
    actor: RequestUser,
    draft: ExcelDraft,
    from: { text?: string | undefined; keyTestId?: string | undefined },
  ): Promise<string[]> {
    const count = draft.file.questions?.count ?? 0;
    if (from.keyTestId) {
      const { test } = await this.access.loadOnline(actor, from.keyTestId);
      const letters = await this.views.lettersOf(test);
      if (letters?.length !== count) throw invalid('KEY_INVALID', []);
      return letters;
    }
    const parsed = parseKey(from.text ?? '', count, MAX_VARIANTS);
    if (parsed.errors.length > 0) throw invalid('KEY_INVALID', parsed.errors);
    return parsed.letters.flatMap((l) => l ?? []);
  }
}

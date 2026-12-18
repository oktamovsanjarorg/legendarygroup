import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import { uuidv7 } from 'uuidv7';
import type { AuditContext } from '../../common/audit/audit.service.js';
import { AppException } from '../../common/errors/app.exception.js';
import type { RequestUser } from '../auth/index.js';
import { FilesService } from '../files/index.js';
import { NotificationsService } from '../notifications/index.js';
import { questionTemplate } from './question-file.js';
import { PaperExcelService } from './paper-excel.service.js';
import { TestsService } from './tests.service.js';

const XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

/**
 * T-154: Excel shablon — so'ragan foydalanuvchining bot chatiga (ADR 0008 §5). Telegram
 * WebView'da blob yuklab olish ishonchsiz; fayl chatda qoladi, to'ldirib qayta yuboriladi.
 */
@Injectable()
export class TestTemplateDeliveryService {
  constructor(
    @Inject(TestsService) private readonly tests: TestsService,
    @Inject(FilesService) private readonly files: FilesService,
    @Inject(NotificationsService) private readonly notifications: NotificationsService,
    @Inject(PaperExcelService) private readonly paper: PaperExcelService,
  ) {}

  async send(actor: RequestUser, testId: string, ctx: AuditContext): Promise<{ status: 'queued' }> {
    const { title } = await this.tests.getTest(actor, testId);
    await this.assertTelegram(actor);
    const buffer = await this.tests.getTemplate(actor, testId);
    return this.deliver(
      actor,
      { title, buffer, fileName: `shablon-${testId.slice(0, 8)}.xlsx` },
      ctx,
    );
  }

  /** T-279: qogʻoz test shabloni (kod, F.I.Sh, «Javoblar») — xuddi shunday bot chatiga. */
  async sendPaper(
    actor: RequestUser,
    testId: string,
    ctx: AuditContext,
  ): Promise<{ status: 'queued' }> {
    const { title, buffer } = await this.paper.template(actor, testId);
    await this.assertTelegram(actor);
    return this.deliver(
      actor,
      { title, buffer, fileName: `javoblar-${testId.slice(0, 8)}.xlsx` },
      ctx,
    );
  }

  /** F-07: savollar Excel shabloni (Savol | A | B | C | D | Toʻgʻri | Ball) — bot chatiga. */
  async sendQuestionTemplate(actor: RequestUser, ctx: AuditContext): Promise<{ status: 'queued' }> {
    await this.assertTelegram(actor);
    const buffer = await questionTemplate();
    return this.deliver(
      actor,
      { title: 'Test shabloni', buffer, fileName: 'test-shablon.xlsx' },
      ctx,
    );
  }

  private async assertTelegram(actor: RequestUser): Promise<void> {
    if (!(await this.notifications.hasTelegram(actor.id)))
      throw new AppException(HttpStatus.CONFLICT, 'NO_TELEGRAM');
  }

  private async deliver(
    actor: RequestUser,
    file: { title: string; buffer: Buffer; fileName: string },
    ctx: AuditContext,
  ): Promise<{ status: 'queued' }> {
    const { title, buffer, fileName } = file;
    const stored = await this.files.ingest(
      buffer,
      { purpose: 'report_export', declaredMime: XLSX, uploadedBy: actor.id },
      ctx,
    );
    await this.notifications.notify({
      userId: actor.id,
      type: 'report_file',
      dedupeKey: `test-template-${uuidv7()}`,
      payload: {
        title,
        body: '',
        fileId: stored.id,
        fileName,
        fileType: 'document',
      },
    });
    return { status: 'queued' };
  }
}

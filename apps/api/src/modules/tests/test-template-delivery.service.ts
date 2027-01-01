import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import type { Clock } from '@lg/domain';
import type { AuditContext } from '../../common/audit/audit.service.js';
import { CLOCK_TOKEN } from '../../common/clock/clock.tokens.js';
import { AppException } from '../../common/errors/app.exception.js';
import type { RequestUser } from '../auth/index.js';
import { FilesService } from '../files/index.js';
import { NotificationsService, pressKey } from '../notifications/index.js';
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
    @Inject(CLOCK_TOKEN) private readonly clock: Clock,
  ) {}

  async send(actor: RequestUser, testId: string, ctx: AuditContext): Promise<{ status: 'queued' }> {
    const { title } = await this.tests.getTest(actor, testId);
    await this.assertTelegram(actor);
    const buffer = await this.tests.getTemplate(actor, testId);
    return this.deliver(
      actor,
      { key: testId, title, buffer, fileName: `shablon-${testId.slice(0, 8)}.xlsx` },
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
      { key: testId, title, buffer, fileName: `javoblar-${testId.slice(0, 8)}.xlsx` },
      ctx,
    );
  }

  /** F-07: savollar Excel shabloni (Savol | A | B | C | D | Toʻgʻri | Ball) — bot chatiga. */
  async sendQuestionTemplate(actor: RequestUser, ctx: AuditContext): Promise<{ status: 'queued' }> {
    await this.assertTelegram(actor);
    const buffer = await questionTemplate();
    return this.deliver(
      actor,
      { key: 'questions', title: 'Test shabloni', buffer, fileName: 'test-shablon.xlsx' },
      ctx,
    );
  }

  private async assertTelegram(actor: RequestUser): Promise<void> {
    if (!(await this.notifications.hasTelegram(actor.id)))
      throw new AppException(HttpStatus.CONFLICT, 'NO_TELEGRAM');
  }

  private async deliver(
    actor: RequestUser,
    file: { key: string; title: string; buffer: Buffer; fileName: string },
    ctx: AuditContext,
  ): Promise<{ status: 'queued' }> {
    const { key, title, buffer, fileName } = file;
    const stored = await this.files.ingest(
      buffer,
      { purpose: 'report_export', declaredMime: XLSX, uploadedBy: actor.id },
      ctx,
    );
    await this.notifications.notify({
      userId: actor.id,
      type: 'report_file',
      dedupeKey: pressKey(`test-template-${key}-${fileName}`, actor.id, this.clock.now()),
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

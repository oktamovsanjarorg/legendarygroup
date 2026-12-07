import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import type {
  ResultsFileRequest,
  ResultsLinkResponse,
  ResultsReportRequest,
  ResultsSendResult,
} from '@lg/contracts';
import { createHash } from 'node:crypto';
import type { Redis } from 'ioredis';
import { uuidv7 } from 'uuidv7';
import type { AuditContext } from '../../common/audit/audit.service.js';
import { AppException } from '../../common/errors/app.exception.js';
import { REDIS_TOKEN } from '../../common/redis/redis.tokens.js';
import type { RequestUser } from '../auth/index.js';
import { FilesService } from '../files/index.js';
import { NotificationsService } from '../notifications/index.js';
import { ResultsFilesService } from './results-files.service.js';
import { DownloadLinksService } from './download-links.service.js';
import { richCard } from './rich-card.js';

/** T-158 bilan bir xil: shu vaqt ichida takror bosish — bitta yuborish. */
const REPEAT_TTL_S = 10 * 60;

/** «Natijalar» fayllarini yetkazish (T-213, ADR 0011): yuklab olish havolasi va bot kartochkasi. */
@Injectable()
export class ResultsDeliveryService {
  constructor(
    @Inject(ResultsFilesService) private readonly results: ResultsFilesService,
    @Inject(DownloadLinksService) private readonly links: DownloadLinksService,
    @Inject(FilesService) private readonly files: FilesService,
    @Inject(NotificationsService) private readonly notifications: NotificationsService,
    @Inject(REDIS_TOKEN) private readonly redis: Redis,
  ) {}

  async link(
    user: RequestUser,
    body: ResultsFileRequest,
    ctx: AuditContext,
  ): Promise<ResultsLinkResponse> {
    const file = await this.results.render(user, body.request, body.format);
    return this.links.create(user, file, ctx);
  }

  async send(
    user: RequestUser,
    req: ResultsReportRequest,
    ctx: AuditContext,
  ): Promise<ResultsSendResult> {
    const id = createHash('sha256')
      .update(JSON.stringify([user.id, req]))
      .digest('hex');
    const key = `results:sent:${id}`;
    if ((await this.redis.set(key, '1', 'EX', REPEAT_TTL_S, 'NX')) !== 'OK')
      return { status: 'already_sent' };
    try {
      await this.deliver(user, req, ctx);
      return { status: 'queued' };
    } catch (err) {
      // Yuborilmadi — qayta bosish ishlashi kerak.
      await this.redis.del(key);
      throw err;
    }
  }

  private async deliver(user: RequestUser, req: ResultsReportRequest, ctx: AuditContext) {
    if (!(await this.notifications.hasTelegram(user.id)))
      throw new AppException(HttpStatus.CONFLICT, 'NO_TELEGRAM');
    const { pdf, excel, ctx: doc } = await this.results.renderBoth(user, req);
    const store = (f: typeof pdf) =>
      this.files.ingest(
        f.buffer,
        { purpose: 'report_export', declaredMime: f.mimeType, uploadedBy: user.id },
        ctx,
      );
    const [pdfFile, excelFile] = await Promise.all([store(pdf), store(excel)]);
    const rich = richCard({
      title: pdf.title,
      subtitle: pdf.subtitle,
      kpis: pdf.kpis,
      org: doc.org,
      generatedAt: doc.generatedAt,
      files: [{ kind: 'pdf' }, { kind: 'excel' }],
    });
    await this.notifications.notify({
      userId: user.id,
      type: 'report_file',
      dedupeKey: `results-${uuidv7()}`,
      payload: {
        title: pdf.title,
        body: pdf.subtitle,
        rich,
        files: [
          { fileId: pdfFile.id, fileName: pdf.filename },
          { fileId: excelFile.id, fileName: excel.filename },
        ],
      },
    });
  }
}

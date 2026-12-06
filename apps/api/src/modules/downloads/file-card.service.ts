import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import type { FileSendResult } from '@lg/contracts';
import type { Redis } from 'ioredis';
import { createHash } from 'node:crypto';
import { uuidv7 } from 'uuidv7';
import type { AuditContext } from '../../common/audit/audit.service.js';
import type { ExportContext, Kpi } from '../../common/export/export-doc.js';
import { AppException } from '../../common/errors/app.exception.js';
import { REDIS_TOKEN } from '../../common/redis/redis.tokens.js';
import type { RequestUser } from '../auth/index.js';
import { FilesService } from '../files/index.js';
import { NotificationsService } from '../notifications/index.js';
import type { DownloadableFile } from './download-links.service.js';
import { richCard } from './rich-card.js';

/** Shu vaqt ichida xuddi shu so'rov — bitta yuborish (T-158 bilan bir xil). */
export const REPEAT_TTL_S = 10 * 60;

/** Kartochka uchun ikkala fayl: sarlavha va KPI — PDF dan. */
export interface CardFiles {
  pdf: DownloadableFile & { title: string; subtitle: string; kpis: readonly Kpi[] };
  excel: DownloadableFile;
  ctx: ExportContext;
}

/**
 * Botga kartochka (T-213/T-215, ADR 0011): PDF va Excel bitta Rich Message'da, `notifications`
 * navbati orqali. Takror bosish (10 daq.) — bitta yuborish; xato bo'lsa — qayta bosish mumkin.
 */
@Injectable()
export class FileCardService {
  constructor(
    @Inject(FilesService) private readonly files: FilesService,
    @Inject(NotificationsService) private readonly notifications: NotificationsService,
    @Inject(REDIS_TOKEN) private readonly redis: Redis,
  ) {}

  /** `request` — dedupe kaliti (foydalanuvchi + so'rov); `render` — faqat kerak bo'lsa chaqiriladi. */
  async send(
    user: RequestUser,
    request: unknown,
    render: () => Promise<CardFiles>,
    ctx: AuditContext,
  ): Promise<FileSendResult> {
    const id = createHash('sha256')
      .update(JSON.stringify([user.id, request]))
      .digest('hex');
    const key = `downloads:sent:${id}`;
    if ((await this.redis.set(key, '1', 'EX', REPEAT_TTL_S, 'NX')) !== 'OK')
      return { status: 'already_sent' };
    try {
      await this.deliver(user, render, ctx);
      return { status: 'queued' };
    } catch (err) {
      await this.redis.del(key);
      throw err;
    }
  }

  private async deliver(user: RequestUser, render: () => Promise<CardFiles>, ctx: AuditContext) {
    // Avval ruxsat va scope (render ichida: 403/404), keyin chat — xato kodi to'g'ri bo'lsin.
    const { pdf, excel, ctx: doc } = await render();
    if (!(await this.notifications.hasTelegram(user.id)))
      throw new AppException(HttpStatus.CONFLICT, 'NO_TELEGRAM');
    const store = (f: DownloadableFile) =>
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
      dedupeKey: `file-card-${uuidv7()}`,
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

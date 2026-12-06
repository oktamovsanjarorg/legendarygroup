import { Controller, Get, HttpStatus, Inject, Param, Res } from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import type { FastifyReply } from 'fastify';
import { NoAudit } from '../../common/audit/audit.decorator.js';
import { Public } from '../../common/decorators/public.decorator.js';
import { AppException } from '../../common/errors/app.exception.js';
import { DownloadLinksService } from './download-links.service.js';

/** RFC 6266: ASCII nom va UTF-8 nusxasi (`filename*`). */
export function contentDisposition(name: string): string {
  const ascii = name.replace(/[^\x20-\x7e]/g, '_').replace(/["\\]/g, '_');
  return `attachment; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(name)}`;
}

/**
 * Yuklab olish (T-213, ADR 0011): `WebApp.downloadFile` cookie/token'siz so'raydi — kirish
 * havoladagi tasodifiy token bilan (10 daqiqa). Telegram Web uchun CORS sarlavhasi shart.
 */
@ApiExcludeController()
@Controller('downloads')
export class DownloadsController {
  constructor(@Inject(DownloadLinksService) private readonly links: DownloadLinksService) {}

  @Get(':token')
  @Public()
  @NoAudit('Fayl yuklab olish (havola berilganda tekshirilgan)')
  async download(@Param('token') token: string, @Res() res: FastifyReply): Promise<void> {
    const file = await this.links.open(token);
    if (!file) throw new AppException(HttpStatus.NOT_FOUND, 'NOT_FOUND');
    res.header('Content-Type', file.mime);
    res.header('Content-Disposition', contentDisposition(file.name));
    res.header('Content-Length', String(file.body.length));
    res.header('Access-Control-Allow-Origin', 'https://web.telegram.org');
    res.header('Cache-Control', 'private, no-store');
    res.header('X-Content-Type-Options', 'nosniff');
    res.send(file.body);
  }
}

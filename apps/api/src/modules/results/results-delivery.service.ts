import { Inject, Injectable } from '@nestjs/common';
import type {
  ResultsFileRequest,
  ResultsLinkResponse,
  ResultsReportRequest,
  ResultsSendResult,
} from '@lg/contracts';
import type { AuditContext } from '../../common/audit/audit.service.js';
import type { RequestUser } from '../auth/index.js';
import { DownloadLinksService, FileCardService } from '../downloads/index.js';
import { ResultsFilesService } from './results-files.service.js';

/** «Natijalar» fayllarini yetkazish (T-213, ADR 0011): yuklab olish havolasi va bot kartochkasi. */
@Injectable()
export class ResultsDeliveryService {
  constructor(
    @Inject(ResultsFilesService) private readonly results: ResultsFilesService,
    @Inject(DownloadLinksService) private readonly links: DownloadLinksService,
    @Inject(FileCardService) private readonly card: FileCardService,
  ) {}

  async link(
    user: RequestUser,
    body: ResultsFileRequest,
    ctx: AuditContext,
  ): Promise<ResultsLinkResponse> {
    const file = await this.results.render(user, body.request, body.format);
    return this.links.create(user, file, ctx);
  }

  send(
    user: RequestUser,
    req: ResultsReportRequest,
    ctx: AuditContext,
  ): Promise<ResultsSendResult> {
    return this.card.send(user, ['results', req], () => this.results.renderBoth(user, req), ctx);
  }
}

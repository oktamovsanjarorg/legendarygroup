import { Inject, Injectable } from '@nestjs/common';
import type {
  FileLinkResponse,
  ReportLinkRequest,
  ReportType,
  SendReportRequest,
  SendReportResult,
} from '@lg/contracts';
import type { AuditContext } from '../../common/audit/audit.service.js';
import type { RequestUser } from '../auth/index.js';
import { DownloadLinksService, FileCardService } from '../downloads/index.js';
import { ReportsService } from './reports.service.js';

/**
 * MS-29 hisobot fayllari (T-215, ADR 0011): Mini App'da yuklab olish havolasi va bot chatiga
 * PDF + Excel kartochkasi — «Natijalar» bilan bir xil yo'l.
 */
@Injectable()
export class ReportsDeliveryService {
  constructor(
    @Inject(ReportsService) private readonly reports: ReportsService,
    @Inject(DownloadLinksService) private readonly links: DownloadLinksService,
    @Inject(FileCardService) private readonly card: FileCardService,
  ) {}

  async link(
    actor: RequestUser,
    type: ReportType,
    body: ReportLinkRequest,
    ctx: AuditContext,
  ): Promise<FileLinkResponse> {
    const { format, ...filter } = body;
    const file = await this.reports.exportReport(type, format, actor, filter);
    return this.links.create(actor, file, ctx);
  }

  send(
    actor: RequestUser,
    type: ReportType,
    body: SendReportRequest,
    ctx: AuditContext,
  ): Promise<SendReportResult> {
    // `format` — eski Mini App'dan; kartochkada ikkala fayl ham bor.
    const filter = { from: body.from, to: body.to, groupBy: body.groupBy };
    return this.card.send(
      actor,
      ['report', type, filter],
      () => this.reports.exportBoth(type, actor, filter),
      ctx,
    );
  }
}

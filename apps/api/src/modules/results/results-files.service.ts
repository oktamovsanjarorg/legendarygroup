import { Inject, Injectable } from '@nestjs/common';
import { PDF_MIME, type ResultsFormat, type ResultsReportRequest, XLSX_MIME } from '@lg/contracts';
import type { Clock } from '@lg/domain';
import { formatDateTime, resultsMessages as t } from '@lg/i18n';
import { CLOCK_TOKEN } from '../../common/clock/clock.tokens.js';
import { renderExcel } from '../../common/export/excel-renderer.js';
import {
  type ExportContext,
  type ExportDoc,
  fileSlug,
  type Kpi,
} from '../../common/export/export-doc.js';
import { renderPdf } from '../../common/export/pdf-renderer.js';
import type { RequestUser } from '../auth/index.js';
import { SettingsService } from '../settings/index.js';
import { ResultsService } from './results.service.js';
import { periodSlug } from './results-doc-kit.js';
import { journalDoc } from './results-journal-doc.js';
import { studentDoc } from './results-student-doc.js';
import { attentionDoc, overviewDoc, testDoc } from './results-summary-docs.js';

export interface ResultsFile {
  buffer: Buffer;
  filename: string;
  mimeType: string;
  title: string;
  subtitle: string;
  /** Bot kartochkasi uchun (T-213). */
  kpis: Kpi[];
}

/**
 * «Natijalar» fayllari (T-212): ruxsat va scope — `ResultsService`da (ekran bilan bir xil),
 * shu yerda faqat hujjat yig'iladi va chiziladi.
 */
@Injectable()
export class ResultsFilesService {
  constructor(
    @Inject(ResultsService) private readonly results: ResultsService,
    @Inject(SettingsService) private readonly settings: SettingsService,
    @Inject(CLOCK_TOKEN) private readonly clock: Clock,
  ) {}

  /** Hisobot → hujjat va fayl nomi asosi (`jurnal-b1-2026-12-01_2026-12-31`). */
  async document(
    user: RequestUser,
    req: ResultsReportRequest,
  ): Promise<{ doc: ExportDoc; name: string }> {
    const f = t.files;
    switch (req.report) {
      case 'journal': {
        const j = await this.results.journal(user, req.query);
        return {
          doc: journalDoc(j),
          name: `${f.journal}-${fileSlug(j.group.name)}-${periodSlug(j)}`,
        };
      }
      case 'student': {
        const s = await this.results.student(user, req.query);
        return { doc: studentDoc(s), name: `${f.student}-${s.student.code}-${periodSlug(s)}` };
      }
      case 'overview': {
        const o = await this.results.overview(user, req.query);
        return { doc: overviewDoc(o), name: `${f.overview}-${o.by}-${periodSlug(o)}` };
      }
      case 'test': {
        const r = await this.results.test(user, req.query);
        return { doc: testDoc(r), name: `${f.test}-${fileSlug(r.test.title)}-${r.test.date}` };
      }
      case 'attention': {
        const a = await this.results.attention(user, req.query);
        return { doc: attentionDoc(a), name: `${f.attention}-${periodSlug(a)}` };
      }
    }
  }

  async context(): Promise<ExportContext> {
    const now = this.clock.now();
    const org = (await this.settings.getSettings()).centerInfo.name;
    return { org, now, generatedAt: formatDateTime(now) };
  }

  async render(
    user: RequestUser,
    req: ResultsReportRequest,
    format: ResultsFormat,
  ): Promise<ResultsFile> {
    const { doc, name } = await this.document(user, req);
    return this.file(doc, name, format, await this.context());
  }

  /** Bitta hujjatdan ikkala format (bot kartochkasi): ma'lumot bir marta o'qiladi. */
  async renderBoth(
    user: RequestUser,
    req: ResultsReportRequest,
  ): Promise<{ pdf: ResultsFile; excel: ResultsFile; ctx: ExportContext }> {
    const { doc, name } = await this.document(user, req);
    const ctx = await this.context();
    const [pdf, excel] = await Promise.all([
      this.file(doc, name, 'pdf', ctx),
      this.file(doc, name, 'excel', ctx),
    ]);
    return { pdf, excel, ctx };
  }

  private async file(
    doc: ExportDoc,
    name: string,
    format: ResultsFormat,
    ctx: ExportContext,
  ): Promise<ResultsFile> {
    const base = { title: doc.title, subtitle: doc.subtitle, kpis: doc.kpis ?? [] };
    if (format === 'excel')
      return {
        ...base,
        buffer: await renderExcel(doc, ctx),
        filename: `${name}.xlsx`,
        mimeType: XLSX_MIME,
      };
    return {
      ...base,
      buffer: await renderPdf(doc, ctx),
      filename: `${name}.pdf`,
      mimeType: PDF_MIME,
    };
  }
}

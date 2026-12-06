import { Inject, Injectable } from '@nestjs/common';
import { formatDateTime } from '@lg/i18n';
import type { Clock } from '@lg/domain';
import { CLOCK_TOKEN } from '../../common/clock/clock.tokens.js';
import { renderExcel } from '../../common/export/excel-renderer.js';
import type { ColumnKind, ExportContext, ExportDoc } from '../../common/export/export-doc.js';
import { renderPdf } from '../../common/export/pdf-renderer.js';
import { SettingsService } from '../settings/index.js';
import type { Cell, ReportTable } from './reports-table.js';

/** Ustun turi birinchi bo'sh bo'lmagan qiymatdan: `bigint` — so'm, son — butun son. */
function kindOf(rows: readonly Cell[][], i: number): ColumnKind {
  const v = rows.map((r) => r[i]).find((x) => x !== null && x !== undefined);
  if (typeof v === 'bigint') return 'money';
  return typeof v === 'number' ? 'int' : 'text';
}

/** Moliya/operatsion hisobot jadvali → umumiy eksport hujjati (T-210). */
export function tableDoc(table: ReportTable): ExportDoc {
  return {
    title: table.title,
    subtitle: table.subtitle,
    orientation: 'auto',
    sheets: [
      {
        name: table.title,
        fixed: 1,
        columns: table.columns.map((label, i) => ({ label, kind: kindOf(table.rows, i) })),
        rows: table.rows,
        total: table.total,
      },
    ],
  };
}

/**
 * Hisobot fayllari (FR-DASH-4): Excel va PDF bitta modeldan. Markaz nomi va vaqt — sozlama va
 * `Clock` dan; ko'rinish `common/export` da (Unicode shrift, sahifa raqami, rangli katak).
 */
@Injectable()
export class ReportsExporterService {
  constructor(
    @Inject(CLOCK_TOKEN) private readonly clock: Clock,
    @Inject(SettingsService) private readonly settings: SettingsService,
  ) {}

  async context(): Promise<ExportContext> {
    const now = this.clock.now();
    const org = (await this.settings.getSettings()).centerInfo.name;
    return { org, now, generatedAt: formatDateTime(now) };
  }

  async excel(doc: ExportDoc): Promise<Buffer> {
    return renderExcel(doc, await this.context());
  }

  async pdf(doc: ExportDoc): Promise<Buffer> {
    return renderPdf(doc, await this.context());
  }

  async exportToExcel(table: ReportTable): Promise<Buffer> {
    return this.excel(tableDoc(table));
  }

  async exportToPdf(table: ReportTable): Promise<Buffer> {
    return this.pdf(tableDoc(table));
  }
}

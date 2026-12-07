import { describe, expect, it } from 'vitest';
import { maskUrl } from '../../common/logger/logger.config.js';
import { contentDisposition } from './downloads.controller.js';
import { richCard } from './rich-card.js';

describe('T-213/T-215 yetkazish', () => {
  it('kartochka: jadval kataklari tekislangan, fayllar attach://f<i>', () => {
    const card = richCard({
      title: 'Guruh jurnali — B1',
      subtitle: 'Davr: 01.12.2026 – 31.12.2026',
      kpis: [{ label: 'Davomat', value: '87,5%' }],
      org: 'LG',
      generatedAt: '07.12.2026 15:00',
      files: [{ kind: 'pdf' }, { kind: 'excel' }],
    }) as { blocks: Record<string, unknown>[] };
    const table = card.blocks.find((b) => b['type'] === 'table') as { cells: unknown[][] };
    expect(table.cells[0]).toEqual([
      { text: 'Davomat', align: 'left', valign: 'middle' },
      { text: { type: 'bold', text: '87,5%' }, align: 'right', valign: 'middle' },
    ]);
    const docs = card.blocks.filter((b) => b['type'] === 'document');
    expect(docs.map((d) => (d['document'] as { media: string }).media)).toEqual([
      'attach://f0',
      'attach://f1',
    ]);
    expect(card.blocks.at(-1)).toEqual({
      type: 'footer',
      text: 'LG · Tayyorlandi: 07.12.2026 15:00',
    });
  });

  it('KPI boʻlmasa jadval yoʻq', () => {
    const card = richCard({
      title: 'X',
      subtitle: 'Y',
      kpis: [],
      org: 'LG',
      generatedAt: '-',
      files: [],
    }) as {
      blocks: { type: string }[];
    };
    expect(card.blocks.map((b) => b.type)).toEqual(['heading', 'paragraph', 'footer']);
  });

  it('Content-Disposition: ASCII va UTF-8 nom', () => {
    expect(contentDisposition('jurnal.pdf')).toBe(
      `attachment; filename="jurnal.pdf"; filename*=UTF-8''jurnal.pdf`,
    );
    expect(contentDisposition('oʻ "x".pdf')).toBe(
      `attachment; filename="o_ _x_.pdf"; filename*=UTF-8''o%CA%BB%20%22x%22.pdf`,
    );
  });

  it('logda token yashiriladi', () => {
    expect(maskUrl('/api/downloads/abcDEF123?x=1')).toBe('/api/downloads/[yashirilgan]?x=1');
    expect(maskUrl('/api/results/journal')).toBe('/api/results/journal');
  });
});

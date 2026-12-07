import ExcelJS from 'exceljs';
import { PDFDocument } from 'pdf-lib';
import { describe, expect, it } from 'vitest';
import { cellText, type ExportDoc, fileSlug, percentTone } from './export-doc.js';
import { renderExcel } from './excel-renderer.js';
import { renderPdf } from './pdf-renderer.js';

const ctx = {
  org: 'Legendary Group',
  now: new Date('2026-12-07T10:00:00Z'),
  generatedAt: '07.12.2026 15:00',
};

/** 30 darsli jurnal — bitta sahifa kengligiga sig'maydi. */
function wideJournal(): ExportDoc {
  const lessons = Array.from({ length: 30 }, (_, i) => ({
    label: `${i + 1}.12`,
    kind: 'mark' as const,
  }));
  return {
    title: 'Guruh jurnali — Ingliz tili B1',
    subtitle: 'Davr: 01.12.2026 – 31.12.2026',
    kpis: [
      { label: 'Davomat', value: '87,5%', tone: 'good' },
      { label: 'Uyga vazifa oʻrtacha', value: '4,2' },
    ],
    sheets: [
      {
        name: 'Jurnal',
        fixed: 2,
        columns: [
          { label: '№', kind: 'int' },
          { label: 'Oʻquvchi' },
          ...lessons,
          { label: 'Davomat %', kind: 'percent' },
        ],
        rows: Array.from({ length: 60 }, (_, r) => [
          r + 1,
          r === 0 ? 'Gʻayratov Oʻktam Шоира' : `Oʻquvchi ${r + 1}`,
          ...lessons.map((_, i) => (i % 7 === 0 ? { v: 'Y', tone: 'bad' as const } : '✓')),
          { v: 86.7, tone: percentTone(86.7) },
        ]),
        note: 'Y — kelmadi, ✓ — keldi.',
      },
      {
        name: 'Toʻlovlar',
        columns: [{ label: 'Oʻquvchi' }, { label: 'Summa', kind: 'money' }],
        rows: [['Ali', 1_250_000n]],
        total: ['Jami', 1_250_000n],
      },
    ],
    legend: [
      { mark: '✓', label: 'keldi', tone: 'good' },
      { mark: 'Y', label: 'kelmadi', tone: 'bad' },
    ],
    orientation: 'auto',
  };
}

describe('eksport hujjati (T-210)', () => {
  it('katak matni: pul, foiz, kasr', () => {
    expect(cellText(1_250_000n, 'money').replace(/\s/g, ' ')).toBe('1 250 000');
    expect(cellText(86.7, 'percent')).toBe('86,7%');
    expect(cellText(4, 'decimal')).toBe('4');
    expect(cellText({ v: 4.25 }, 'decimal')).toBe('4,3');
    expect(cellText(null)).toBe('');
  });

  it('fayl nomi lotin harflarda', () => {
    expect(fileSlug('Guruh jurnali — Oʻzbek tili')).toBe('guruh-jurnali-ozbek-tili');
    expect(fileSlug('***')).toBe('hisobot');
  });

  it('PDF: oʻzbek/kirill harflari, keng jadval albomda va boʻlaklarga boʻlinadi', async () => {
    const pdf = await PDFDocument.load(await renderPdf(wideJournal(), ctx));
    const pages = pdf.getPages();
    expect(pages.length).toBeGreaterThan(2);
    const { width, height } = pages[0]!.getSize();
    expect(width).toBeGreaterThan(height);
    expect(pdf.getTitle()).toBe('Guruh jurnali — Ingliz tili B1');
  }, 30_000); // ~1 s; turbo parallel yuklamasida 10 s dan oshishi mumkin

  it('Excel: xulosa + har jadval varaq, son son boʻlib, sarlavha qotirilgan', async () => {
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load((await renderExcel(wideJournal(), ctx)) as never);
    expect(wb.worksheets.map((w) => w.name)).toEqual(['Xulosa', 'Jurnal', 'Toʻlovlar']);
    const journal = wb.getWorksheet('Jurnal')!;
    expect(journal.views[0]).toMatchObject({ state: 'frozen', xSplit: 2, ySplit: 4 });
    expect(journal.getCell(5, 2).value).toBe('Gʻayratov Oʻktam Шоира');
    const pct = journal.getCell(5, 33);
    expect(pct.value).toBeCloseTo(0.867);
    expect(pct.numFmt).toBe('0.0%');
    const pay = wb.getWorksheet('Toʻlovlar')!;
    expect(pay.getCell(5, 2).value).toBe(1_250_000);
    expect(pay.getCell(6, 1).value).toBe('Jami');
  });

  it('boʻsh jadval ham fayl beradi', async () => {
    const doc: ExportDoc = {
      title: 'Boʻsh',
      subtitle: '—',
      sheets: [{ name: 'A', columns: [{ label: 'X' }], rows: [] }],
    };
    expect((await renderPdf(doc, ctx)).subarray(0, 4).toString()).toBe('%PDF');
    expect((await renderExcel(doc, ctx)).length).toBeGreaterThan(1000);
  });
});

it.runIf(process.env['EXPORT_SAMPLE_DIR'])('namuna fayllar (koʻz bilan tekshirish)', async () => {
  const { writeFile } = await import('node:fs/promises');
  const dir = process.env['EXPORT_SAMPLE_DIR'] ?? '';
  await writeFile(`${dir}/sample.pdf`, await renderPdf(wideJournal(), ctx));
  await writeFile(`${dir}/sample.xlsx`, await renderExcel(wideJournal(), ctx));
});

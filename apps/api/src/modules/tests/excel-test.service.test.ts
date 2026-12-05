import ExcelJS from 'exceljs';
import { describe, expect, it } from 'vitest';
import { ExcelTestService } from './excel-test.service.js';

/** T-302 AC: 500 qatorli fayl ≤ 10 s (FR-GRD-4). */
describe('ExcelTestService — 500 qator', () => {
  it('oldindan koʻrish 10 soniyadan tez, hammasi kod boʻyicha mos', async () => {
    const students = Array.from({ length: 500 }, (_, i) => ({
      id: `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`,
      fullName: `Oʻquvchi ${i}`,
      code: i + 1,
    }));
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet('Natijalar');
    ws.addRow(['Oʻquvchi kodi', 'F.I.Sh', 'Umumiy ball', 'Reading']);
    for (const s of students) ws.addRow([s.code, s.fullName, 30, 15]);
    const buffer = Buffer.from(await wb.xlsx.writeBuffer());

    const started = performance.now();
    const res = await new ExcelTestService().parseExcelResults(
      buffer,
      { maxScore: 40, sections: [{ name: 'Reading', maxScore: 20 }] },
      students,
    );
    expect(performance.now() - started).toBeLessThan(10_000);
    expect(res.matched).toHaveLength(500);
    expect(res.matched[0]?.sectionScores).toEqual([{ sectionName: 'Reading', score: 15 }]);
  });
});

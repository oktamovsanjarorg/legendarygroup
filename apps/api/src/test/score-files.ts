import ExcelJS from 'exceljs';

export type Rows = ExcelJS.CellValue[][];

export async function xlsx(sheets: Record<string, Rows>): Promise<Buffer> {
  const book = new ExcelJS.Workbook();
  for (const [name, rows] of Object.entries(sheets)) book.addWorksheet(name).addRows(rows);
  return Buffer.from(await book.xlsx.writeBuffer());
}

export interface ScannedPupil {
  roll: string;
  name: string;
  set: 'A' | 'B' | 'C' | 'D';
  /** Har savol: toʻgʻri / notoʻgʻri / boʻsh / ikki variant. */
  marks: ('+' | '-' | ' ' | '2')[];
}

/** Titul skaneri eksporti (varaq «Reports»): hamma katak — matn, har savolga uchta ustun. Ismlar oʻylab topilgan. */
export function scannerRows(exam: string, pupils: readonly ScannedPupil[]): Rows {
  const n = pupils[0]?.marks.length ?? 0;
  const head =
    'Exam|Exam Set|Roll No|Name|Total Marks|Grade|Rank|Correct Answers|Incorrect Answers';
  const questions = Array.from({ length: n }, (_, i) =>
    ['Options', 'Key', 'Marks'].map((x) => `Q ${i + 1} ${x}`),
  );
  const chosen = { '+': 'B', '-': 'C', ' ': null, '2': 'A, C' };
  return [
    [...head.split('|'), 'Not Answered', 'Subject 1', ...questions.flat()],
    ...pupils.map((p, i) => {
      const count = (m: string) => String(p.marks.filter((x) => m.includes(x)).length);
      const total = `${count('+')}.0`;
      return [
        ...[exam, p.set, p.roll, p.name, total, null, String(i + 1)],
        ...[count('+'), count('-2'), count(' '), total],
        ...p.marks.flatMap((m) => [chosen[m], 'B', m === '+' ? '1.0' : '0.0']),
      ];
    }),
  ];
}

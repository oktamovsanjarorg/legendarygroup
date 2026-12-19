import {
  HEADER_ERROR,
  parseQuestionLines,
  parseQuestionTable,
  type QuestionParseResult,
} from '@lg/domain';
import ExcelJS from 'exceljs';
import JSZip from 'jszip';

/** Import fayli: 5 MB gacha (base64 → bayt). */
export const MAX_IMPORT_BYTES = 5_000_000;

const fail = (message: string): QuestionParseResult => ({
  questions: [],
  errors: [{ line: 0, message }],
});

const DELIMS = [';', '\t', ','] as const;

const detectDelimiter = (src: string): string => {
  const first = src.split(/\r?\n/u, 1)[0] ?? '';
  return DELIMS.reduce((best, d) => (first.split(d).length > first.split(best).length ? d : best));
};

const unquote = (c: string) => (c.startsWith('"') ? c.slice(1, -1).replace(/""/gu, '"') : c);

/** CSV: `,` `;` yoki tab ajratgich (Excel mintaqasiga qarab), qo'shtirnoqli maydonlar. */
export function parseCsv(text: string): string[][] {
  const src = text.replace(/^\uFEFF/u, '');
  const d = detectDelimiter(src);
  const token = new RegExp(`("(?:[^"]|"")*"|[^${d}\\r\\n"]*)(${d}|\\r\\n|\\n|\\r|$)`, 'gy');
  const rows: string[][] = [];
  let row: string[] = [];
  while (token.lastIndex <= src.length) {
    const m = token.exec(src);
    if (!m) break;
    row.push(unquote(m[1] ?? ''));
    if (m[2] !== d) {
      rows.push(row);
      row = [];
    }
    if (m[2] === '' || m[0] === '') break;
  }
  return rows.filter((r) => r.length > 1 || r[0] !== '');
}

const cellText = (v: ExcelJS.CellValue): string => {
  if (v === null || v === undefined) return '';
  if (typeof v === 'object' && 'richText' in v) return v.richText.map((r) => r.text).join('');
  if (typeof v === 'object' && 'result' in v) return String(v.result ?? '');
  if (typeof v === 'object' && 'text' in v) return String(v.text);
  return String(v);
};

async function xlsxRows(buf: Buffer): Promise<string[][]> {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(buf as never);
  const rows: string[][] = [];
  wb.worksheets[0]?.eachRow({ includeEmpty: true }, (row, n) => {
    const cells = Array.from({ length: row.cellCount }, (_, i) =>
      cellText(row.getCell(i + 1).value),
    );
    rows[n - 1] = cells;
  });
  return Array.from(rows, (r) => r ?? []);
}

const unescapeXml = (s: string) =>
  s
    .replace(/&lt;/gu, '<')
    .replace(/&gt;/gu, '>')
    .replace(/&quot;/gu, '"')
    .replace(/&apos;/gu, "'")
    .replace(/&amp;/gu, '&');

/** .docx → paragraflar (word/document.xml). Jadval kataklari ham alohida paragraf bo'ladi. */
export async function docxLines(buf: Buffer): Promise<string[]> {
  const zip = await JSZip.loadAsync(buf);
  const xml = await zip.file('word/document.xml')?.async('string');
  if (!xml) throw new Error('NO_DOCUMENT');
  return [...xml.matchAll(/<w:p[ >][\s\S]*?<\/w:p>/gu)]
    .map((p) => {
      const body = p[0].replace(/<w:tab\s*\/>/gu, ' ').replace(/<w:br\s*\/>/gu, '\n');
      const text = [...body.matchAll(/<w:t(?:\s[^>]*)?>([\s\S]*?)<\/w:t>|(\n)/gu)]
        .map((m) => (m[2] ? '\n' : unescapeXml(m[1] ?? '')))
        .join('');
      return text;
    })
    .flatMap((t) => t.split('\n'));
}

/** Fayl turi kengaytmadan: .xlsx, .csv, .docx. */
export async function parseQuestionFile(
  fileName: string,
  buf: Buffer,
): Promise<QuestionParseResult> {
  const ext = fileName.toLowerCase().split('.').pop();
  try {
    if (ext === 'xlsx') return parseQuestionTable(await xlsxRows(buf));
    if (ext === 'csv') return parseQuestionTable(parseCsv(buf.toString('utf8')));
    if (ext === 'docx') return parseQuestionLines(await docxLines(buf));
  } catch {
    return fail(`Fayl oʻqilmadi: .${ext} fayli buzilgan yoki boshqa formatda.`);
  }
  return fail(
    ext === 'doc' || ext === 'xls'
      ? 'Eski format (.doc/.xls) qoʻllanmaydi: faylni .docx yoki .xlsx qilib saqlang.'
      : 'Faqat .xlsx, .csv yoki .docx fayl yuklang.',
  );
}

export { HEADER_ERROR };

/** Shablon: namunali jadval + «Qoidalar» varag'i. */
export async function questionTemplate(): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('Savollar');
  ws.addRow(['Savol', 'A', 'B', 'C', 'D', 'Toʻgʻri', 'Ball']).font = { bold: true };
  ws.addRow(['2 + 2 nechiga teng?', '3', '4', '5', '6', 'B', 1]);
  ws.addRow(['Oʻzbekiston poytaxti qaysi shahar?', 'Samarqand', 'Toshkent', 'Buxoro', '', 'B', 2]);
  ws.columns.forEach((c, i) => {
    c.width = i === 0 ? 48 : 16;
  });
  const help = wb.addWorksheet('Qoidalar');
  [
    'Birinchi qator — sarlavha, uni oʻzgartirmang.',
    'Savol: matn (1000 belgigacha). Variantlar: A dan F gacha, kamida 2 ta; boʻsh joy qoldirmang.',
    'Toʻgʻri: variant harfi (A, B, C…).',
    'Ball: ixtiyoriy, boʻsh boʻlsa 1. Kasr: 1,5.',
    'Bir faylda 200 tagacha savol.',
  ].forEach((t) => help.addRow([t]));
  help.getColumn(1).width = 100;
  return Buffer.from(await wb.xlsx.writeBuffer());
}

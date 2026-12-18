import JSZip from 'jszip';
import { describe, expect, it } from 'vitest';
import { docxLines, parseCsv, parseQuestionFile } from './question-file.js';

const para = (t: string) => `<w:p><w:r><w:t xml:space="preserve">${t}</w:t></w:r></w:p>`;
async function docx(lines: string[]): Promise<Buffer> {
  const zip = new JSZip();
  zip.file(
    'word/document.xml',
    `<?xml version="1.0"?><w:document><w:body>${lines.map(para).join('')}</w:body></w:document>`,
  );
  return zip.generateAsync({ type: 'nodebuffer' });
}

describe('savollar fayli', () => {
  it('CSV: ; , tab, qoʻshtirnoq, boʻsh qatorlar', () => {
    expect(parseCsv('a;b;c\r\n"x;1";"he said ""hi""";\n\n1;2;3')).toEqual([
      ['a', 'b', 'c'],
      ['x;1', 'he said "hi"', ''],
      ['1', '2', '3'],
    ]);
    expect(parseCsv('\uFEFFa,b\n1,2\n')).toEqual([
      ['a', 'b'],
      ['1', '2'],
    ]);
  });

  it('Word: paragraflar, & < > belgilar, savollar va javoblar kaliti', async () => {
    const buf = await docx([
      '1. 2 &lt; 3 toʻgʻrimi?',
      'A) Ha',
      'B) Yoʻq',
      '2. Poytaxt?',
      'A) Toshkent B) Buxoro',
      'Javoblar: 1-A 2-A',
    ]);
    expect((await docxLines(buf))[0]).toBe('1. 2 < 3 toʻgʻrimi?');
    const r = await parseQuestionFile('Test.DOCX', buf);
    expect(r.errors).toEqual([]);
    expect(r.questions.map((q) => q.correct)).toEqual(['a', 'a']);
  });

  it('buzuq fayl va eski format — aniq xabar', async () => {
    expect((await parseQuestionFile('a.docx', Buffer.from('zip emas'))).errors[0]?.message).toMatch(
      /oʻqilmadi/u,
    );
    expect((await parseQuestionFile('a.doc', Buffer.from('x'))).errors[0]?.message).toMatch(
      /\.docx/u,
    );
  });
});

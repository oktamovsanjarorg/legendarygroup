import ExcelJS from 'exceljs';
import { describe, expect, it } from 'vitest';
import { type Rows, scannerRows, xlsx } from '../../../test/score-files.js';
import { knownStudents } from '../test-import.logic.js';
import { parseExamDate } from './exam.js';
import { readScoreFile, ScoreFileProblem } from './read.js';

const known = knownStudents(
  [
    ['Aliyev Ali', 301],
    ['Valiyev Vali', 302],
    ['Qodirov Hasan', 303],
    ['Samiyev Sami', 1],
  ].map(([fullName, code]) => ({
    id: String(code),
    fullName: String(fullName),
    codes: [Number(code)],
  })),
);
const read = async (sheets: Record<string, Rows> | Buffer, sections: string[] = []) => {
  const buffer = Buffer.isBuffer(sheets) ? sheets : await xlsx(sheets);
  try {
    const file = await readScoreFile(buffer, { sections, title: 'Dekabr testi', known });
    return file.rows.map((r) => [r.row, r.code, r.name, r.score.num ?? r.score.text]);
  } catch (e) {
    if (e instanceof ScoreFileProblem) return e.code;
    throw e;
  }
};

describe('FR-GRD-4: ustozning oʻz Excel fayli', () => {
  it('namuna fayl: kod, ism, ball va boʻlimlar', async () => {
    const rows: Rows = [
      ['Oʻquvchi kodi', 'F.I.Sh', 'Umumiy ball (maks. 189)', 'Kimyo (maks. 93)'],
      [301, 'Aliyev Ali', 56.5, 31.1],
      [302, 'Valiyev Vali', '62,2', ''],
    ];
    const file = await readScoreFile(await xlsx({ Natijalar: rows }), {
      sections: ['Kimyo'],
      title: '',
      known,
    });
    expect(file.rows[0]).toMatchObject({ code: 301, name: 'Aliyev Ali', score: { num: 56.5 } });
    expect(file.rows[0]?.sections[0]).toMatchObject({ sectionName: 'Kimyo', cell: { num: 31.1 } });
    expect(file.rows[1]?.score.num).toBe(62.2);
  });

  it('tartib raqami kod emas: sarlavhasi «№» yoki «ID» boʻlsa ham (1 — boshqa bolaning kodi)', async () => {
    const body: Rows = [
      [1, 'Aliyev Ali', 40],
      [2, 'Valiyev Vali', 50],
      [3, 'Qodirov Hasan', 60],
    ];
    const want = [
      [2, null, 'Aliyev Ali', 40],
      [3, null, 'Valiyev Vali', 50],
      [4, null, 'Qodirov Hasan', 60],
    ];
    for (const title of ['№', 'T/r', 'ID', 'Kod'])
      expect(await read({ A: [[title, 'F.I.Sh', 'Ball'], ...body] }), title).toEqual(want);
    // Ism yoʻq, faqat 1, 2, 3 — kimniki ekani nomaʼlum
    expect(
      await read({
        A: [
          ['Kod', 'Ball'],
          [1, 40],
          [2, 50],
          [3, 60],
        ],
      }),
    ).toBe('NO_NAMES');
  });

  it('sarlavha pastda, ortiqcha ustunlar, ustunlar joyi almashgan, «Jami» qatori', async () => {
    const rows: Rows = [
      ['Kimyo 2-guruh, dekabr natijalari'],
      [],
      ['Jami ball', 'Toʻgʻri javoblar', 'Telefon', 'Ism familiya', 'Oʻrin'],
      [56.5, 20, 901234567, 'Ali Aliyev', 2],
      [70, 25, 901234568, 'Vali Valiyev', 1],
      [126.5, 45, null, 'Jami', null],
    ];
    expect(await read({ A: rows })).toEqual([
      [4, null, 'Ali Aliyev', 56.5],
      [5, null, 'Vali Valiyev', 70],
    ]);
  });

  it('familiya va ism alohida, kirillcha sarlavha va ismlar, formulali ball', async () => {
    const rows: Rows = [
      ['№', 'Имя', 'Фамилия', 'Умумий балл'],
      [1, 'Али', 'Алиев', { formula: 'SUM(1,2)', result: 33.1 }],
      [2, 'Хасан', 'Кодиров', '45,5'],
    ];
    expect(await read({ A: rows })).toEqual([
      [2, null, 'Алиев Али', 33.1],
      [3, null, 'Кодиров Хасан', 45.5],
    ]);
  });

  it('ikki qavatli sarlavha: «Ball» ostida fanlar va «Jami»', async () => {
    const book = new ExcelJS.Workbook();
    const s = book.addWorksheet('A');
    s.addRows([
      ['№', 'F.I.Sh', 'Ball', '', ''],
      ['', '', 'Kimyo', 'Biologiya', 'Jami'],
      [1, 'Aliyev Ali', 30, 20, 50],
    ]);
    s.mergeCells('A1:A2');
    s.mergeCells('B1:B2');
    s.mergeCells('C1:E1');
    const buffer = Buffer.from(await book.xlsx.writeBuffer());
    expect(await read(buffer)).toEqual([[3, null, 'Aliyev Ali', 50]]);
  });

  it('sarlavhasiz fayl: ism roʻyxatdan, ball — yagona sonli ustun', async () => {
    const rows: Rows = [
      [1, 'Aliyev', 'Ali', 40],
      [2, 'Valiyev', 'Vali', 50],
      [3, 'Qodirov', 'Hasan', 45],
    ];
    expect(await read({ A: rows })).toEqual([
      [1, null, 'Aliyev Ali', 40],
      [2, null, 'Valiyev Vali', 50],
      [3, null, 'Qodirov Hasan', 45],
    ]);
  });

  it('ishonch yoʻq — taxmin emas, sababi aytiladi', async () => {
    const who: Rows[number] = ['Aliyev Ali', 40, 50];
    expect(await read({ A: [['F.I.Sh', 'Kimyo ball', 'Biologiya ball'], who] })).toBe(
      'MANY_SCORES',
    );
    expect(await read({ A: [['F.I.Sh', 'Sinf', 'Telefon'], who] })).toBe('NO_SCORE');
    expect(
      await read({
        A: [
          ['F.I.Sh', 'Natija (%)'],
          ['Aliyev Ali', 40],
        ],
      }),
    ).toBe('NO_SCORE');
    expect(
      await read({
        A: [
          ['Tovar', 'Narx'],
          ['Qalam', 5],
        ],
      }),
    ).toBe('NO_NAMES');
    expect(await read({ A: [] })).toBe('NO_NAMES');
    expect(await read(Buffer.from('bu excel emas'))).toBe('UNREADABLE');
  });

  it('bir nechta varaq: har guruh alohida — birga; bitta guruhning ikki testi — soʻraladi', async () => {
    const head = ['F.I.Sh', 'Ball'];
    const one = (name: string, ball: number): Rows => [head, [name, ball]];
    const file = await readScoreFile(
      await xlsx({ Izoh: [['Salom']], G1: one('Aliyev Ali', 5), G2: one('Valiyev Vali', 6) }),
      { sections: [], title: '', known },
    );
    expect(file.rows.map((r) => [r.sheet, r.row, r.name])).toEqual([
      ['G1', 2, 'Aliyev Ali'],
      ['G2', 2, 'Valiyev Vali'],
    ]);
    expect(new Set(file.rows.map((r) => r.id)).size).toBe(2);
    const noyabr = one('Aliyev Ali', 5);
    expect(await read({ Noyabr: noyabr, Oktabr: one('Aliyev Ali', 6) })).toBe('MANY_SHEETS');
    // Varaq nomi test nomi bilan bir xil — oʻsha olinadi
    expect(await read({ Noyabr: noyabr, 'Dekabr testi': one('Aliyev Ali', 6) })).toEqual([
      [2, null, 'Aliyev Ali', 6],
    ]);
  });

  it('titul skaneri eksporti: Roll No — kod, Total Marks — ball, savol ustunlari aralashmaydi', async () => {
    const rows = scannerRows('21-dekabr', [
      { roll: '301', name: 'Aliyev Ali', set: 'A', marks: ['+', '+', '-'] },
      { roll: '302', name: 'Valiyev Vali', set: 'C', marks: ['+', ' ', '2'] },
    ]);
    const file = await readScoreFile(await xlsx({ Reports: rows }), {
      sections: [],
      title: '',
      known,
    });
    expect(file.exam).toBe('21-dekabr');
    expect(file.rows.map((r) => [r.code, r.name, r.score.num])).toEqual([
      [301, 'Aliyev Ali', 2],
      [302, 'Valiyev Vali', 1],
    ]);
  });
});

describe('fayldagi sana', () => {
  it('lotin, ruscha, raqamli; yili yozilmasa — test sanasiga eng yaqini', () => {
    expect(parseExamDate('21-dekabr', '2026-12-30')).toBe('2026-12-21');
    expect(parseExamDate('21-dekabr', '2027-01-03')).toBe('2026-12-21');
    expect(parseExamDate('5 января', '2026-12-30')).toBe('2027-01-05');
    expect(parseExamDate('21.12.2025', '2026-12-30')).toBe('2025-12-21');
    expect(parseExamDate('31-fevral', '2026-12-30')).toBeNull();
    expect(parseExamDate('1-blok sinov', '2026-12-30')).toBeNull();
  });
});

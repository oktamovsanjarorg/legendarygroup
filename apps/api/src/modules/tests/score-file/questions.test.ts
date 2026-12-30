import { describe, expect, it } from 'vitest';
import { type Rows, scannerRows, xlsx } from '../../../test/score-files.js';
import { knownStudents } from '../test-import.logic.js';
import { readScoreFile, ScoreFileProblem } from './read.js';

const NAMES = ['Aliyev Ali', 'Valiyev Vali', 'Qodirov Hasan', 'Samiyev Sami'];
const known = knownStudents(
  NAMES.map((fullName, i) => ({ id: String(i), fullName, codes: [301 + i] })),
);
const read = async (sheets: Record<string, Rows>, key?: string) => {
  try {
    const f = await readScoreFile(await xlsx(sheets), {
      sections: [],
      title: '',
      known,
      key: key ? [...key] : null,
    });
    return {
      ...f,
      list: f.rows.map((r) => [
        r.name,
        r.score.num ?? r.score.text,
        r.answers?.map((a) => a ?? '_').join('') ?? null,
      ]),
    };
  } catch (e) {
    if (!(e instanceof ScoreFileProblem)) throw e;
    return { problem: e.code, questions: undefined, list: undefined };
  }
};
const cells = (text: string) => [...text].map((c) => (c === ' ' ? null : c));

describe('T-586 har savolga 0/1 yoki +/−', () => {
  it('raqamli sarlavha, 0/1 va jami: savollar topiladi, ball — yigʻindi', async () => {
    const f = await read({
      A: [
        ['Kimyo, dekabr sinovi'],
        ['№', 'F.I.Sh', 1, 2, 3, 4, 'Jami'],
        [1, 'Aliyev Ali', 1, 0, 1, 1, 3],
        [2, 'Valiyev Vali', 0, 0, null, 1, 1],
        [null, 'Oʻrtacha', 0.5, 0, 0.5, 1, 2],
      ],
    });
    expect(f.questions).toEqual({
      kind: 'marks',
      count: 4,
      points: [1000, 1000, 1000, 1000],
      key: null,
      variants: 'one',
    });
    expect(f.list).toEqual([
      ['Aliyev Ali', 3, '1011'],
      ['Valiyev Vali', 1, '00_1'],
    ]);
    expect(f).toMatchObject({ heading: 'Kimyo, dekabr sinovi', totalMismatch: 0 });
  });

  it('+/− va «1-savol» sarlavhasi; ikki qavatli sarlavha; raqamsiz ustunlar', async () => {
    const plus = await read({
      A: [
        ['Ism', '1-savol', '2-savol', '3-savol'],
        ['Aliyev Ali', '+', '-', '+'],
        ['Valiyev Vali', '−', '✓', null],
      ],
    });
    expect(plus.list).toEqual([
      ['Aliyev Ali', 2, '101'],
      ['Valiyev Vali', 1, '01_'],
    ]);
    const double = await read({
      A: [
        ['F.I.Sh', 'Savollar', null, null],
        [null, 1, 2, 3],
        ['Aliyev Ali', 1, 1, 0],
      ],
    });
    expect(double.list).toEqual([['Aliyev Ali', 2, '110']]);
    const bare = await read({
      A: [
        ['F.I.Sh', null, null, null, null, null],
        ['Aliyev Ali', 1, 1, 0, 1, 0],
        ['Valiyev Vali', 0, 1, 0, 1, 0],
      ],
    });
    expect(bare.list?.[0]).toEqual(['Aliyev Ali', 3, '11010']);
  });

  it('har savolning oʻz bali (0 / 3,1); qisman ball — savol emas, umumiy ball olinadi', async () => {
    const f = await read({
      A: [
        ['F.I.Sh', 1, 2, 3, 'Ball'],
        ['Aliyev Ali', 1.1, 3.1, 0, 4.2],
        ['Valiyev Vali', 1.1, 0, 2.1, 3.2],
      ],
    });
    expect(f.questions?.points).toEqual([1100, 3100, 2100]);
    expect(f.list?.map((r) => r[1])).toEqual([4.2, 3.2]);
    const partial = await read({
      A: [
        ['F.I.Sh', 1, 2, 3, 'Jami'],
        ['Aliyev Ali', 5, 3, 0, 8],
        ['Valiyev Vali', 2, 4, 1, 7],
      ],
    });
    expect(partial.questions).toBeNull();
    expect(partial.list?.map((r) => r[1])).toEqual([8, 7]);
  });

  it('«Jami» savollarga mos emas — necha qatorda farq borligi aytiladi', async () => {
    const f = await read({
      A: [
        ['F.I.Sh', 1, 2, 3, 'Jami'],
        ['Aliyev Ali', 1, 1, 0, 3],
        ['Valiyev Vali', 1, 0, 0, 1],
      ],
    });
    expect(f).toMatchObject({
      totalMismatch: 1,
      list: [
        ['Aliyev Ali', 2, '110'],
        ['Valiyev Vali', 1, '100'],
      ],
    });
  });

  it('tanilmagan belgi — qatorning bali son emas, jimgina 0 boʻlmaydi', async () => {
    const f = await read({
      A: [
        ['F.I.Sh', ...Array.from({ length: 6 }, (_, i) => i + 1)],
        ['Aliyev Ali', 1, 1, 0, 1, 0, 1],
        ['Valiyev Vali', 1, '??', 0, 1, 1, 1],
      ],
    });
    expect(f.list).toEqual([
      ['Aliyev Ali', 4, '110101'],
      ['Valiyev Vali', '??', null],
    ]);
  });
});

describe('T-586 har savolga a/b/c/d', () => {
  const head = ['Kod', 'F.I.Sh', 1, 2, 3, 4];

  it('kalit faylda: oxirgi yoki birinchi qatorda, alohida varaqda', async () => {
    const pupils: Rows = [
      [301, 'Aliyev Ali', ...cells('abcd')],
      [302, 'Valiyev Vali', ...cells('ABD ')],
    ];
    const want = [
      ['Aliyev Ali', 4, 'abcd'],
      ['Valiyev Vali', 2, 'abd_'],
    ];
    const last = await read({ A: [head, ...pupils, [null, 'Kalit', ...cells('ABCD')]] });
    expect(last.questions).toMatchObject({ kind: 'answers', key: ['a', 'b', 'c', 'd'] });
    expect(last.list).toEqual(want);
    const first = await read({ A: [head, [null, 'Toʻgʻri javob', ...cells('abcd')], ...pupils] });
    expect(first.list).toEqual(want);
    const sheet = await read({
      Javoblar: [head, ...pupils],
      Kalit: [['Savol', 'Javob'], ...[...'abcd'].map((c, i) => [i + 1, c])],
    });
    expect(sheet.list).toEqual(want);
  });

  it('kalit yoʻq: soʻraladi; xodim yozgan kalit bilan ball hisoblanadi', async () => {
    const rows: Rows = [
      head,
      [301, 'Aliyev Ali', ...cells('abcd')],
      [302, 'Valiyev Vali', ...cells('аб а')],
    ];
    const asked = await read({ A: rows });
    expect(asked.questions).toMatchObject({ kind: 'answers', key: null, count: 4 });
    const given = await read({ A: rows }, 'abca');
    expect(given.list).toEqual([
      ['Aliyev Ali', 3, 'abcd'],
      ['Valiyev Vali', 3, 'ab_a'],
    ]);
    // Uzunligi mos kelmagan kalit ishlatilmaydi
    expect((await read({ A: rows }, 'abc')).questions?.key).toBeNull();
  });

  it('javoblar bitta katakda (qogʻoz test shabloni)', async () => {
    const f = await read(
      {
        A: [
          ['Kod', 'F.I.Sh', 'Javoblar'],
          [301, 'Aliyev Ali', 'abcda'],
          [302, 'Valiyev Vali', 'ab-d'],
        ],
      },
      'abcda',
    );
    expect(f.questions).toMatchObject({ kind: 'answers', count: 5 });
    expect(f.list).toEqual([
      ['Aliyev Ali', 5, 'abcda'],
      ['Valiyev Vali', 3, 'ab_d_'],
    ]);
  });

  it('variantlar: har birining kaliti boʻlsa — 0/1, kaliti yoʻq boʻlsa — bitta kalit bilan baholanmaydi', async () => {
    const top = ['F.I.Sh', 'Variant', 1, 2, 3];
    const pupils: Rows = [
      ['Aliyev Ali', 'A', ...cells('abc')],
      ['Valiyev Vali', 'B', ...cells('bcc')],
    ];
    const keys: Rows = [
      ['Kalit A', null, ...cells('abc')],
      ['Kalit B', null, ...cells('bcd')],
    ];
    const f = await read({ A: [top, ...pupils, ...keys] });
    expect(f.questions).toMatchObject({ kind: 'marks', key: null, variants: 'unknown' });
    expect(f.list).toEqual([
      ['Aliyev Ali', 3, '111'],
      ['Valiyev Vali', 2, '110'],
    ]);
    expect(await read({ A: [top, ...pupils] })).toMatchObject({ problem: 'VARIANT_KEYS' });
  });
});

describe('T-586 titul skaneri eksporti', () => {
  const pupils = NAMES.map((name, i) => ({
    roll: String(301 + i),
    name,
    set: 'ABCD'[i] as 'A',
    marks: Array.from(
      { length: 30 },
      (_, q) => (['+', '-', '+', ' ', '2'] as const)[(q + i) % 5] ?? '+',
    ),
  }));

  it('variantlar kaliti har xil: 0/1, boʻsh va ikki variant ajratiladi, savollar tartibi bir xil', async () => {
    const f = await read({ Reports: scannerRows('21-dekabr', pupils) });
    expect(f.questions).toMatchObject({ kind: 'marks', count: 30, variants: 'same', key: null });
    expect(f.list?.[0]).toEqual(['Aliyev Ali', 12, '101_0'.repeat(6)]);
    expect(f).toMatchObject({ exam: '21-dekabr', totalMismatch: 0 });
  });

  it('bitta variant: haqiqiy kalit va belgilangan harflar olinadi', async () => {
    const one = pupils.map((p) => ({ ...p, set: 'A' as const }));
    const f = await read({ Reports: scannerRows('21-dekabr', one) });
    expect(f.questions).toMatchObject({ kind: 'answers', variants: 'one' });
    expect(f.questions?.key?.join('')).toBe('badcabddca'.repeat(3));
  });
});

describe('T-586 savolsiz fayllar adashtirmaydi', () => {
  it('fan ballari va oylar savol deb olinmaydi; formulasi hisoblanmagan fayl — sababi aytiladi', async () => {
    const f = await read({
      A: [
        ['F.I.Sh', 'Ball (maks. 189)'],
        ['Aliyev Ali', 100],
      ],
    });
    expect(f).toMatchObject({ questions: null, maxScore: 189 });
    const stale = { formula: 'SUM(B1:B2)' } as never;
    expect(
      await read({
        A: [
          ['F.I.Sh', 'Ball'],
          ['Aliyev Ali', stale],
        ],
      }),
    ).toMatchObject({
      problem: 'FORMULAS',
    });
  });
});

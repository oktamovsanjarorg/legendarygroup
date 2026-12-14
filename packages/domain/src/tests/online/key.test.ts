import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { parseAnswerRow, parseKey, rangeText } from './key.js';
import { normalizeChoice, normalizeText, parseNumber } from './normalize.js';

describe('T-270 parseKey — erkin formatdagi kalit (utest 01 §4.2, BR-44)', () => {
  it.each([
    ['abcdabcd', 8],
    ['a b c d a b c d', 8],
    ['1-a, 2-b, 3-c, 4-d', 4],
    ['1a 2b 3c 4d', 4],
    ['1) A\n2) B\n3) C', 3],
    ['а б в г', 4],
    ['1234', 4],
    ['ABCD', 4],
  ])('%j', (text, n) => {
    const r = parseKey(text, n);
    expect(r.errors).toEqual([]);
    expect(r.letters.join('')).toBe('abcdabcd'.slice(0, n));
  });

  it('raqamlangan rejim tartibsiz boʻlsa ham joyiga qoʻyadi', () => {
    expect(parseKey('3-c 1-a 4-d 2-b', 4).letters).toEqual(['a', 'b', 'c', 'd']);
  });

  it('kirill в — uchinchi harf, yaʼni c (vizual B emas)', () => {
    expect(parseKey('вввв', 4).letters).toEqual(['c', 'c', 'c', 'c']);
  });

  it('yetishmasa aniq xato: qaysi savollar tushib qolgan', () => {
    const r = parseKey('abcd'.repeat(22), 90);
    expect(r.errors).toEqual([
      'Kalitda 88 ta javob bor, savollar soni 90 ta. 89 va 90 tushib qolganga oʻxshaydi.',
    ]);
    expect(parseKey('1-a 2-b 5-c 6-d', 6).errors[0]).toContain('3 va 4 tushib qolganga');
  });

  it('ortiqcha boʻlsa va variantdan tashqari harf boʻlsa — xato', () => {
    expect(parseKey('abcde', 4).errors[0]).toBe('Kalitda 5 ta javob bor, savollar soni 4 ta.');
    expect(parseKey('abce', 4).errors).toEqual([
      '4-savolda «e» bor, lekin variantlar soni 4 ta (a–d).',
    ]);
    expect(parseKey('abce', 4, 5).errors).toEqual([]);
    expect(parseKey('abxd', 4).errors).toEqual(['3-savolda «x» — variant emas.']);
  });

  it('rangeText: qisqa roʻyxat', () => {
    expect(rangeText([89, 90])).toBe('89 va 90');
    expect(rangeText([3, 5, 7])).toBe('3, 5 va 7');
    expect(rangeText([12, 13, 14, 20])).toBe('12–14 va 20');
  });

  it('xossa: lotin harflar ketma-ketligi istalgan ajratgich bilan — oʻzi qaytadi', () => {
    fc.assert(
      fc.property(
        fc.array(fc.constantFrom('a', 'b', 'c', 'd'), { minLength: 1, maxLength: 200 }),
        fc.constantFrom('', ' ', ', ', '\n'),
        (letters, sep) => {
          const r = parseKey(letters.join(sep), letters.length);
          expect(r.errors).toEqual([]);
          expect(r.letters).toEqual(letters);
        },
      ),
    );
  });
});

describe('T-270 normalizatsiya (BR-43)', () => {
  it('variant: katta-kichik, kirill, raqam, ①; belgilanmagan — null', () => {
    expect(['A', 'а', 'А', '1', '①'].map(normalizeChoice)).toEqual(['a', 'a', 'a', 'a', 'a']);
    expect(['Д', 'е', '6'].map(normalizeChoice)).toEqual(['e', 'f', 'f']);
    expect(['', '-', '_', '.', null, 'g', '7', 'ab'].map(normalizeChoice)).toEqual(
      Array(8).fill(null),
    );
  });

  it('matn: NFKC, bitta apostrof, oxirgi tinish belgisi, ortiqcha boʻshliq', () => {
    expect(normalizeText('  O‘ZBEKISTON   Respublikasi!  ')).toBe("o'zbekiston respublikasi");
    expect(normalizeText('H2 SO4', { ignoreSpaces: true })).toBe('h2so4');
  });

  it('xossa: matn normalizatsiyasi idempotent', () => {
    fc.assert(
      fc.property(fc.string(), (s) => {
        expect(normalizeText(normalizeText(s))).toBe(normalizeText(s));
      }),
    );
  });

  it('raqam: mingliklar, vergul, kasr; tushunarsiz — null', () => {
    const v = (s: string) => {
      const r = parseNumber(s);
      return r && Number(r.n) / Number(r.d);
    };
    expect([
      v('1 000'),
      v("1'000"),
      v('12,5'),
      v('1,000.5'),
      v('1,000,000'),
      v('1/2'),
      v('-3'),
    ]).toEqual([1000, 1000, 12.5, 1000.5, 1_000_000, 0.5, -3]);
    expect([parseNumber('abc'), parseNumber('1/0'), parseNumber('')]).toEqual([null, null, null]);
  });
});

describe('parseAnswerRow (T-279)', () => {
  it('boʻsh savol xato emas: qisqa qator, «-», raqamlangan', () => {
    expect(parseAnswerRow('ab-d', 5)).toEqual({ letters: ['a', 'b', null, 'd', null], errors: [] });
    expect(parseAnswerRow('1-a 3-c 5-b', 5).letters).toEqual(['a', null, 'c', null, 'b']);
    expect(parseAnswerRow('абвг', 4).letters).toEqual(['a', 'b', 'c', 'd']);
  });

  it('ortiqcha javob va variant emasligi — xato', () => {
    expect(parseAnswerRow('abcde', 4).errors).toEqual([
      'Qatorda 5 ta javob bor, savollar soni 4 ta.',
    ]);
    expect(parseAnswerRow('abx', 3).errors).toEqual(['3-savolda «x» — variant emas.']);
  });
});

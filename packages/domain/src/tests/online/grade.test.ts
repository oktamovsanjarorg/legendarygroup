import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import {
  type Expected,
  gradeAttempt,
  type GradeInput,
  percentOf,
  type Section,
  validateSections,
} from './grade.js';

const one = (n: number, extra: Partial<Section> = {}): Section[] => [
  { id: 's1', from: 1, to: n, pointsMilli: 1000n, ...extra },
];
const choiceKeys = (letters: string) =>
  new Map<number, Expected>([...letters].map((v, i) => [i + 1, { t: 'choice', v }]));
const answers = (letters: string | (string | null)[]) =>
  new Map([...letters].map((v, i) => [i + 1, v === ' ' ? null : v]));
const grade = (over: Partial<GradeInput> & Pick<GradeInput, 'keys' | 'answers'>) =>
  gradeAttempt({ sections: one(over.keys.size), scale: 'percent', ...over });

/** DTM: 1–30 × 3.1, 31–60 × 2.1, 61–90 × 1.1 (uchta majburiy fan) = 189. */
const DTM: Section[] = [
  { id: 'blok1', from: 1, to: 30, pointsMilli: 3100n },
  { id: 'blok2', from: 31, to: 60, pointsMilli: 2100n },
  { id: 'mat', from: 61, to: 70, pointsMilli: 1100n },
  { id: 'ona', from: 71, to: 80, pointsMilli: 1100n },
  { id: 'tarix', from: 81, to: 90, pointsMilli: 1100n },
];

describe('T-270 gradeAttempt — utest 01 §9 holatlari', () => {
  it('#1 hamma toʻgʻri: 100%, raw = max', () => {
    const r = grade({ keys: choiceKeys('abcd'), answers: answers('abcd') });
    expect(r).toMatchObject({
      percent: 100,
      rawMilli: 4000n,
      maxMilli: 4000n,
      correct: 4,
      scaled: 100,
    });
  });

  it('#2, #22 hamma boʻsh: 0, jarima yoʻq (penalty bor boʻlsa ham)', () => {
    const r = gradeAttempt({
      sections: one(4, { penaltyMilli: 250n }),
      keys: choiceKeys('abcd'),
      answers: new Map(),
      scale: 'percent',
    });
    expect(r).toMatchObject({ rawMilli: 0n, blank: 4, wrong: 0, percent: 0 });
  });

  it('#3 javob kalitdan uzun — ortiqchasi eʼtiborsiz; qisqa — yetishmagani boʻsh', () => {
    expect(grade({ keys: choiceKeys('ab'), answers: answers('abcd') })).toMatchObject({
      correct: 2,
      percent: 100,
    });
    expect(grade({ keys: choiceKeys('abcd'), answers: answers('ab') })).toMatchObject({
      correct: 2,
      blank: 2,
    });
  });

  it('#4, #5 kirill harf va raqam bilan javob', () => {
    expect(grade({ keys: choiceKeys('abcd'), answers: answers('абвг') }).correct).toBe(4);
    expect(grade({ keys: choiceKeys('abcd'), answers: answers('1234') }).correct).toBe(4);
    expect(grade({ keys: choiceKeys('abcd'), answers: answers('ABCD') }).correct).toBe(4);
  });

  it('#6 void savol — hammaga toʻliq ball, state = void', () => {
    const keys = choiceKeys('abcd').set(2, { t: 'void' });
    const r = grade({ keys, answers: answers('a dd') });
    expect(r.perQuestion[1]).toMatchObject({ state: 'void', pointsMilli: 1000n });
    // 1 toʻgʻri, 2 void, 3 notoʻgʻri, 4 toʻgʻri
    expect(r.rawMilli).toBe(3000n);
  });

  it('#7 any: ["a","c"] — ikkalasi ham toʻgʻri', () => {
    const keys = new Map<number, Expected>([[1, { t: 'choice', any: ['a', 'c'] }]]);
    expect(grade({ keys, answers: answers('a') }).correct).toBe(1);
    expect(grade({ keys, answers: answers('c') }).correct).toBe(1);
    expect(grade({ keys, answers: answers('b') }).wrong).toBe(1);
  });

  it('#11, #12 numeric: 12,5 = 12.5; tolerance chegarasi inklyuziv (float xatosiz)', () => {
    const keys = new Map<number, Expected>([[1, { t: 'numeric', v: 12.5, tol: 0.01 }]]);
    for (const a of ['12,5', '12.5', '12.51', '12.49', '25/2']) {
      expect(grade({ keys, answers: new Map([[1, a]]) }).correct, a).toBe(1);
    }
    for (const a of ['12.511', '12.48', 'oʻn ikki']) {
      expect(grade({ keys, answers: new Map([[1, a]]) }).wrong, a).toBe(1);
    }
    const pct = new Map<number, Expected>([[1, { t: 'numeric', v: 200, tolPct: 1 }]]);
    expect(grade({ keys: pct, answers: new Map([[1, '202']]) }).correct).toBe(1);
    expect(grade({ keys: pct, answers: new Map([[1, '202.01']]) }).wrong).toBe(1);
    const exact = new Map<number, Expected>([[1, { t: 'numeric', v: 1000 }]]);
    expect(grade({ keys: exact, answers: new Map([[1, '1 000']]) }).correct).toBe(1);
  });

  it('#13, #14 text: apostrof variantlari; kirill translit faqat uz+cyr da', () => {
    const keys = new Map<number, Expected>([[1, { t: 'text', any: ['oʻzbek'] }]]);
    for (const a of ["o'zbek", 'oʻzbek', 'o`zbek', 'O’zbek.', '  oʼzbek  ']) {
      expect(grade({ keys, answers: new Map([[1, a]]) }).correct, a).toBe(1);
    }
    const cyr = new Map<number, Expected>([[1, { t: 'text', any: ['kislorod'], norm: 'uz+cyr' }]]);
    expect(grade({ keys: cyr, answers: new Map([[1, 'Кислород']]) }).correct).toBe(1);
    const plain = new Map<number, Expected>([[1, { t: 'text', any: ['kislorod'] }]]);
    expect(grade({ keys: plain, answers: new Map([[1, 'кислород']]) }).wrong).toBe(1);
  });

  it('#15 DTM 90 savol hammasi toʻgʻri — aniq 189.0 (millipoint, float yoʻq)', () => {
    const key = 'abcd'.repeat(23).slice(0, 90);
    const r = gradeAttempt({
      sections: DTM,
      keys: choiceKeys(key),
      answers: answers(key),
      scale: 'dtm189',
    });
    expect(r.rawMilli).toBe(189_000n);
    expect(r.scaled).toBe(189);
    expect(r.sections.map((s) => s.rawMilli)).toEqual([
      93_000n,
      63_000n,
      11_000n,
      11_000n,
      11_000n,
    ]);
  });

  it('#16 DTM faqat majburiylar toʻgʻri — 33.0', () => {
    const key = 'abcd'.repeat(23).slice(0, 90);
    const given = [...key].map((c, i) => (i >= 60 ? c : null));
    const r = gradeAttempt({
      sections: DTM,
      keys: choiceKeys(key),
      answers: answers(given),
      scale: 'dtm189',
    });
    expect(r.scaled).toBe(33);
    expect(r.blank).toBe(60);
  });

  it('#19, #20 boʻlimlar 1..N ni qoplamasa yoki ustma-ust tushsa — xato', () => {
    expect(validateSections(DTM, 90)).toEqual([]);
    expect(validateSections([{ id: 'a', from: 1, to: 25, pointsMilli: 1000n }], 30)[0]).toContain(
      '26–30',
    );
    const overlap = validateSections(
      [
        { id: 'a', from: 1, to: 20, pointsMilli: 1000n },
        { id: 'b', from: 15, to: 30, pointsMilli: 1000n },
      ],
      30,
    );
    expect(overlap[0]).toContain('ustma-ust');
    expect(validateSections([{ id: 'a', from: 3, to: 30, pointsMilli: 1000n }], 30)[0]).toContain(
      '1–2',
    );
    expect(validateSections(one(201), 201)).toHaveLength(1);
  });

  it('#23 manfiy yigʻindi (koʻp jarima) — 0 ga qisiladi', () => {
    const r = gradeAttempt({
      sections: one(4, { penaltyMilli: 2000n }),
      keys: choiceKeys('abcd'),
      answers: answers('bcdd'),
      scale: 'percent',
    });
    expect(r.rawMilli).toBe(0n);
    expect(r.perQuestion[0]?.pointsMilli).toBe(-2000n);
  });

  it('five_point: 86 / 71 / 56 chegaralar, sozlanadi', () => {
    const keys = choiceKeys('a'.repeat(100));
    const g = (n: number, fivePoint?: [number, number, number]) =>
      gradeAttempt({
        sections: one(100),
        keys,
        answers: answers('a'.repeat(n)),
        scale: 'five_point',
        fivePoint,
      }).grade;
    expect([g(86), g(85), g(71), g(56), g(55)]).toEqual(['5', '4', '4', '3', '2']);
    expect(g(80, [80, 60, 40])).toBe('5');
  });

  it('#24 200 savol × 500 oʻquvchi < 2 s', () => {
    const key = 'abcd'.repeat(50);
    const keys = choiceKeys(key);
    const t0 = performance.now();
    for (let i = 0; i < 500; i++) {
      gradeAttempt({
        sections: one(200),
        keys,
        answers: answers(key.slice(i % 200)),
        scale: 'percent',
      });
    }
    expect(performance.now() - t0).toBeLessThan(2000);
  });
});

describe('T-270 gradeAttempt — xossalar (fast-check)', () => {
  const letter = fc.constantFrom('a', 'b', 'c', 'd');
  const input = fc
    .tuple(
      fc.array(letter, { minLength: 1, maxLength: 60 }),
      fc.array(fc.option(letter), { maxLength: 70 }),
    )
    .map(([key, given]) => ({ key: key.join(''), given }));

  it('0 ≤ raw ≤ max, 0 ≤ foiz ≤ 100, toʻgʻri + notoʻgʻri + boʻsh = N', () => {
    fc.assert(
      fc.property(input, fc.bigInt({ min: 0n, max: 5000n }), ({ key, given }, penaltyMilli) => {
        const r = gradeAttempt({
          sections: one(key.length, { penaltyMilli }),
          keys: choiceKeys(key),
          answers: new Map(given.map((v, i) => [i + 1, v])),
          scale: 'percent',
        });
        expect(r.rawMilli >= 0n && r.rawMilli <= r.maxMilli).toBe(true);
        expect(r.percent).toBeGreaterThanOrEqual(0);
        expect(r.percent).toBeLessThanOrEqual(100);
        expect(r.correct + r.wrong + r.blank).toBe(key.length);
      }),
    );
  });

  it('kalitning oʻzi bilan javob — har doim 100%; percentOf aniq', () => {
    fc.assert(
      fc.property(input, ({ key }) => {
        expect(grade({ keys: choiceKeys(key), answers: answers(key) }).percent).toBe(100);
      }),
    );
    expect(percentOf(1n, 3n)).toBe(33.3);
    expect(percentOf(2n, 3n)).toBe(66.7);
    expect(percentOf(1n, 8n)).toBe(12.5);
  });
});

import type { ExcelImportView, TestResultsResponse } from '@lg/contracts';
import { testExcelMessages as t } from '@lg/i18n';
import { describe, expect, it } from 'vitest';
import { callback, savedTexts, summaryButtons, summaryText } from './bot-text.js';
import { parseTyped } from './typed-value.js';

const ID = '0195e7a0-0000-7000-8000-000000000001';
const row = (rowNumber: number, rawIdentifier: string, reason: string) => ({
  rowNumber,
  rawIdentifier,
  reason,
});
const view = (over: Partial<ExcelImportView> = {}): ExcelImportView => ({
  id: ID,
  status: 'pending',
  kind: 'marks',
  fileName: 'a.xlsx',
  rowCount: 6,
  title: 'Kimyo <b>blok</b>',
  date: '2026-12-21',
  questionCount: 30,
  maxScore: 30,
  groups: [{ id: 'g', name: '9-A', count: 2 }],
  groupOptions: [{ id: 'g', name: '9-A', count: 2 }],
  needs: null,
  keyTests: [],
  notes: [],
  average: 61,
  best: 82,
  preview: { matched: [], suggested: [], unmatched: [] },
  testId: null,
  duplicateOf: null,
  ...over,
});

const results = (n: number, name = 'Aliyev Ali'): TestResultsResponse =>
  ({
    test: {
      id: ID,
      title: 'Kimyo',
      date: '2026-12-21',
      maxScore: 30,
      sections: [],
      questionCount: 30,
      rasch: true,
    },
    rows: Array.from({ length: n }, (_, i) => ({
      fullName: `${name} ${i}`,
      score: 21,
      pct: 70,
      correct: 21,
      rasch: 58.1,
      level: i === 0 ? 'B' : null,
    })),
  }) as unknown as TestResultsResponse;

describe('T-586 bot matnlari', () => {
  it('fayldagi nom va ism HTML boʻlib ketmaydi', () => {
    const text = summaryText(
      view({
        preview: {
          matched: [],
          suggested: [],
          unmatched: [row(2, '<a href="x">Ali</a>', 'STUDENT_NOT_FOUND')],
        },
      }),
    );
    expect(text).toContain('Kimyo &lt;b&gt;blok&lt;/b&gt;');
    expect(text).not.toContain('<a ');
  });

  it('yozilmaydiganlar sababi boʻyicha alohida; koʻp boʻlsa — qisqartiriladi', () => {
    const names = Array.from({ length: 8 }, (_, i) => row(i, `Ism${i}`, 'STUDENT_NOT_FOUND'));
    const text = summaryText(
      view({
        preview: {
          matched: [],
          suggested: [],
          unmatched: [...names, row(20, 'Arxiv', 'ARCHIVED'), row(21, 'Boʻsh', 'NO_SCORE')],
        },
      }),
    );
    expect(text).toContain(`Ism4, ${t.more.replace('{n}', '3')}`);
    expect(text).toContain(t.archived.replace('{n}', '1').replace('{names}', 'Arxiv'));
    expect(text).toContain(t.noScore.replace('{n}', '1').replace('{names}', 'Boʻsh'));
  });

  it('T-591 guruhlar sarlavhada: ikkitasi — sanogʻi bilan, toʻrttadan koʻpi — qisqa', () => {
    const matched = Array.from({ length: 36 }, (_, i) => ({ rowNumber: i }));
    const head = (counts: number[]) =>
      summaryText(
        view({
          groups: counts.map((count, i) => ({ id: `g${i}`, name: `Kimyo ${i + 1}`, count })),
          preview: { matched: matched as never, suggested: [], unmatched: [] },
        }),
      ).split('\n');
    expect(head([33, 3]).slice(0, 2)).toEqual([
      '📊 <b>Kimyo 1</b> 33 · <b>Kimyo 2</b> 3',
      '36 oʻquvchi topildi',
    ]);
    expect(head([20, 9, 4, 2, 1])[0]).toBe(
      '📊 <b>Kimyo 1</b> 20 · <b>Kimyo 2</b> 9 · <b>Kimyo 3</b> 4 · yana 2 guruh: 3',
    );
  });

  it('T-591 boshqa ustoz guruhidagi — sababi bilan; tasdiqlashga yoʻllanmaydi', () => {
    const unmatched = [row(2, 'Begona Botir', 'OTHER_TEACHER')];
    const text = summaryText(view({ preview: { matched: [], suggested: [], unmatched } }));
    expect(text).toContain('🚫 Boshqa ustozning guruhida 1 kishi, saqlanmaydi: Begona Botir');
    expect(text).not.toContain(t.confirmLater);
  });

  const found = (studentName: string, why: 'name' | 'code', written: string | number) => ({
    studentName,
    check: {
      why,
      rawIdentifier: why === 'name' ? String(written) : studentName,
      code: why === 'code' ? Number(written) : 7,
    },
  });
  const differs = (...matched: ReturnType<typeof found>[]) =>
    summaryText(view({ preview: { matched: matched as never, suggested: [], unmatched: [] } }))
      .split('\n')
      .filter((line) => /^(✏️|🔢)/u.test(line));
  const byName = found('Sinovov Alisher', 'name', 'Sinovov Alisser');
  const byCode = found('Namunayev Bobur', 'code', 224);

  it('BR-35 faqat ismi boshqacha: ilovadagi ism, qavsda fayldagisi', () => {
    expect(differs(byName)).toEqual([
      '✏️ Ismi faylda boshqacharoq, lekin topildi: Sinovov Alisher (faylda Sinovov Alisser)',
    ]);
  });

  it('BR-35 faqat titul kodi boshqa: qavsda fayldagi kod', () => {
    expect(differs(byCode)).toEqual([
      '🔢 Titul kodi boshqa, ismi boʻyicha topildi: Namunayev Bobur (faylda 224)',
    ]);
  });

  it('BR-35 ikkala sabab — ikki qator; fayldagi yozuv ekranlanadi', () => {
    expect(differs(byCode, found('Sinovov Alisher', 'name', '<b>$& Alisser</b>'))).toEqual([
      '✏️ Ismi faylda boshqacharoq, lekin topildi: Sinovov Alisher (faylda &lt;b&gt;$&amp; Alisser&lt;/b&gt;)',
      '🔢 Titul kodi boshqa, ismi boʻyicha topildi: Namunayev Bobur (faylda 224)',
    ]);
  });

  it('BR-35 uzun roʻyxat — beshtasi va «yana N kishi»', () => {
    const many = Array.from({ length: 8 }, (_, i) => found(`Sinov ${i}`, 'code', 100 + i));
    const [line = ''] = differs(...many);
    expect(line).toContain(`Sinov 4 (faylda 104), ${t.more.replace('{n}', '3')}`);
    expect(line).not.toContain('Sinov 5');
  });

  it('hech kim topilmagan boʻlsa «Saqlash» yoʻq; tugma maʼlumoti 64 baytdan oshmaydi', () => {
    const datas = summaryButtons(view(), 'https://x').flatMap((r) =>
      r.flatMap((b) => b.data ?? []),
    );
    expect(datas.some((d) => d.startsWith('xl:save'))).toBe(false);
    expect(Buffer.byteLength(callback('keytest', ID, 'menu'))).toBeLessThanOrEqual(64);
  });

  it('natija: toʻgʻri javob, foiz, Rasch va daraja; uzun roʻyxat Telegram chegarasidan oshmaydi', () => {
    const [text = ''] = savedTexts(results(2), null, 0);
    expect(text).toContain('1. Aliyev Ali 0: 21/30, 70%, <b>58,1</b> (B)');
    expect(text).toContain(`(${t.noLevel})`);
    const long = savedTexts(results(200, 'Juda uzun ismli oʻquvchi & <otasi>'), null, 3);
    expect(long.length).toBeGreaterThan(1);
    for (const part of long) expect(part.length).toBeLessThanOrEqual(4096);
    expect(long.join('\n')).toContain(t.restInFile.replace('{n}', '80'));
    expect(long.at(-1)).toContain(t.notSent);
  });
});

describe('T-586 yozilgan qiymat', () => {
  const today = '2026-12-30';
  it.each([
    ['21.12.2026', '2026-12-21'],
    ['21-dekabr', '2026-12-21'],
  ])('sana «%s»', (text, date) => {
    expect(parseTyped('date', text, today)).toEqual({ patch: { date } });
  });
  it('kelajakdagi, tushunarsiz sana va chegaradan tashqari ball rad etiladi', () => {
    expect(parseTyped('date', '31.12.2026', today)).toEqual({ error: t.futureDate });
    expect(parseTyped('date', 'kecha', today)).toEqual({ error: t.badDate });
    expect(parseTyped('max', '0', today)).toEqual({ error: t.badMax });
    expect(parseTyped('max', '1001', today)).toEqual({ error: t.badMax });
    expect(parseTyped('max', ' 189 ', today)).toEqual({ patch: { maxScore: 189 } });
  });
});

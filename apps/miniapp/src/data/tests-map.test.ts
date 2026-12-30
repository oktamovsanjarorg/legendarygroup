import type { ImportPreviewResponse, TestResultItem } from '@lg/contracts';
import { miniappMessages as t } from '@lg/i18n';
import { describe, expect, it } from 'vitest';
import {
  fileBase64,
  importNotes,
  MAX_EXCEL_BYTES,
  scoreStudents,
  validateExcelFile,
} from './tests-map.js';
import { confirmImportBody, excelConfirmBody, toImportRows } from './import-rows.js';
import { groupCounts } from '../screens/teacher/import-review.js';

describe('tests-map (T-302, BR-35)', () => {
  const preview: ImportPreviewResponse = {
    matched: [
      {
        rowNumber: 2,
        studentId: 'st-1',
        studentName: 'Ali Valiyev',
        studentCode: 101,
        matchType: 'code',
        score: 35,
        sectionScores: [{ sectionName: 'Reading', score: 35 }],
      },
    ],
    suggested: [
      {
        rowNumber: 4,
        rawIdentifier: 'Madina A.',
        score: 32,
        sectionScores: [{ sectionName: 'Reading', score: 32 }],
        suggestedStudentId: 'st-2',
        suggestedStudentName: 'Madina Aliyeva',
        suggestedStudentCode: 102,
        similarity: 0.85,
      },
    ],
    unmatched: [
      { rowNumber: 3, rawIdentifier: 'Nomaʼlum', reason: 'STUDENT_NOT_FOUND', value: '21.0' },
      { rowNumber: 5, rawIdentifier: 'Xato ball', reason: 'INVALID_SCORE', value: '101' },
    ],
  };

  it('toImportRows: har bir qator turi (matched, fuzzy, not_found, bad_score) qator bo‘yicha tartiblangan', () => {
    const decisions = new Map<number, 'accept' | 'reject'>([[4, 'accept']]);
    const rows = toImportRows(preview, decisions);

    expect(rows).toHaveLength(4);
    expect(rows[0]).toMatchObject({ row: 2, kind: 'matched', name: 'Ali Valiyev', score: 35 });
    expect(rows[1]).toMatchObject({ row: 3, kind: 'not_found', name: 'Nomaʼlum', score: 21 });
    // Topilmagan oʻquvchining balli ham koʻrinadi — natija yoʻqolmasin
    expect(rows[1]).toMatchObject({ place: '3-qator', why: 'Guruhda topilmadi' });
    expect(rows[2]).toMatchObject({
      row: 4,
      kind: 'fuzzy',
      name: 'Madina Aliyeva',
      raw: 'Madina A.',
      why: t.testImport.whyName,
      score: 32,
      decision: 'accept',
    });
    expect(rows[3]).toMatchObject({ row: 5, kind: 'bad_score', name: 'Xato ball', value: '101' });
  });

  it('T-556 scoreStudents: roʻyxatda yoʻq oʻquvchining eski balli qulflangan qatorda qoladi', () => {
    const students = [{ id: 'a', fullName: 'Ali', code: 104, absent: false }];
    const result = (studentId: string, studentName: string) =>
      ({ studentId, studentName, score: 5 }) as TestResultItem;
    const rows = scoreStudents({ groupNames: [], students }, [
      result('a', 'Ali'),
      result('b', 'Arxivdagi'),
    ]);
    expect(rows).toEqual([
      { id: 'a', name: 'Ali', code: 104, absent: false },
      { id: 'b', name: 'Arxivdagi', locked: true },
    ]);
  });

  it('confirmImportBody: faqat matched va qabul qilingan takliflar kiradi', () => {
    const decisions = new Map<number, 'accept' | 'reject'>([[4, 'accept']]);
    const body = confirmImportBody(preview, decisions);
    expect(body.results).toHaveLength(2);
    expect(body.results[0]?.studentId).toBe('st-1');
    expect(body.results[1]?.studentId).toBe('st-2');

    const rejectedDecisions = new Map<number, 'accept' | 'reject'>([[4, 'reject']]);
    const body2 = confirmImportBody(preview, rejectedDecisions);
    expect(body2.results).toHaveLength(1);
    expect(body2.results[0]?.studentId).toBe('st-1');
  });

  it('nega soʻralyapti: kod zid yoki guruhsiz; testda yoʻq boʻlsa qoʻshib yoziladi', () => {
    const [base] = preview.suggested;
    if (!base) throw new Error('taklif yoʻq');
    const ask = (x: Partial<typeof base>) => {
      const p = { ...preview, matched: [], unmatched: [], suggested: [{ ...base, ...x }] };
      const [row] = toImportRows(p);
      const body = confirmImportBody(p, new Map([[4, 'accept']]));
      return [row?.kind === 'fuzzy' ? row.why : '', body.results[0]?.addToTest];
    };
    expect(ask({ why: 'code' })).toEqual([t.testImport.whyCode, undefined]);
    expect(ask({ why: 'name', addToTest: true })).toEqual([t.testImport.whyName, true]);
    expect(ask({ why: 'group', addToTest: true })).toEqual([t.testImport.whyDay, true]);
  });

  it('BR-35 eslab qolingan qator tayyor; ochilsa savol boʻladi va «Ha»siz yozilmaydi', () => {
    const [first] = preview.matched;
    if (!first) throw new Error('mos qator yoʻq');
    const file = { name: 'Ali V', code: 101 };
    const remembered = { ids: ['m1'], rawIdentifier: 'Ali V', file, why: 'name' as const };
    const p = { ...preview, suggested: [], unmatched: [], matched: [{ ...first, remembered }] };
    const rows = (d?: 'ask' | 'accept') => toImportRows(p, new Map(d ? [[2, d]] : []));
    const results = (d?: 'ask' | 'accept') =>
      confirmImportBody(p, new Map(d ? [[2, d]] : [])).results;
    expect(rows()[0]).toMatchObject({ kind: 'matched', remembered: true });
    expect(rows('ask')[0]).toMatchObject({ kind: 'fuzzy', raw: 'Ali V, 101' });
    expect(results()).toHaveLength(1);
    expect(results()[0]).not.toHaveProperty('remember');
    expect(results('ask')).toEqual([]);
    expect(results('accept')[0]?.remember).toEqual(file);
  });

  it('izohlar: sana farqi va arxiv; bir nechta varaqda — varaq nomi', () => {
    const away = { rowNumber: 100_005, sheet: 'G2', sheetRow: 5, rawIdentifier: 'Ali' };
    const p: ImportPreviewResponse = {
      ...preview,
      unmatched: [{ ...away, reason: 'ARCHIVED' }],
      exam: { title: '21-dekabr', date: '2026-12-21' },
    };
    expect(importNotes(p, '2026-12-30')).toEqual({
      matched: 'Faylda sana 21.12.2026, testda esa 30.12.2026.',
    });
    const row = toImportRows(p).find((r) => r.kind === 'not_found');
    expect(row).toMatchObject({ place: 'G2, 5-qator', why: 'Arxivda', archived: true });
  });

  it('validateExcelFile: 5 MB cheklovi va faqat .xlsx', () => {
    const smallFile = new File([new Uint8Array(100)], 'test.xlsx');
    expect(validateExcelFile(smallFile).ok).toBe(true);
    expect(validateExcelFile(new File([new Uint8Array(100)], 'natija.csv'))).toEqual({
      ok: false,
      error: t.testImport.fileNotXlsx,
    });

    const largeFile = new File([new Uint8Array(MAX_EXCEL_BYTES + 10)], 'katta.xlsx');
    const res = validateExcelFile(largeFile);
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.error).toBe(t.testImport.fileTooLarge);
    }
  });

  it('fileBase64: fayl baytlarini base64 matnga o‘tkazadi', async () => {
    const text = 'hello test';
    const blob = new Blob([text], { type: 'text/plain' });
    const file = new File([blob], 'test.txt');
    const b64 = await fileBase64(file);
    expect(btoa(text)).toBe(b64);
  });
});

describe('T-591 bir xil ismli va guruhlar', () => {
  const file = { name: 'Adashev Adham', code: null };
  const candidate = (studentId: string, groupName: string) => ({
    studentId,
    studentName: 'Adashev Adham',
    studentCode: 101,
    groupName,
  });
  const p: ImportPreviewResponse = {
    matched: [],
    suggested: [],
    unmatched: [
      {
        rowNumber: 3,
        rawIdentifier: 'Adashev Adham',
        reason: 'AMBIGUOUS_NAME',
        score: 7,
        file,
        candidates: [candidate('s1', 'Kimyo 1'), candidate('s2', 'Kimyo 2')],
      },
    ],
  };

  it('tanlanmaguncha hech narsa ketmaydi; tanlangani guruhi va yozuvi bilan', () => {
    expect(excelConfirmBody(p, new Map())).toEqual({ accept: [], picks: [], reject: [] });
    const picked = new Map([[3, 'pick:s2' as const]]);
    expect(excelConfirmBody(p, picked)).toEqual({
      accept: [],
      reject: [],
      picks: [{ rowNumber: 3, studentId: 's2' }],
    });
    expect(confirmImportBody(p, picked).results).toEqual([
      { studentId: 's2', score: 7, sectionScores: [], remember: file },
    ]);
    expect(groupCounts(toImportRows(p, picked))).toEqual([{ name: 'Kimyo 2', n: 1 }]);
  });
});

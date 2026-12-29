import type { ImportPreviewResponse, TestResultItem } from '@lg/contracts';
import { miniappMessages as t } from '@lg/i18n';
import { describe, expect, it } from 'vitest';
import {
  confirmImportBody,
  fileBase64,
  MAX_EXCEL_BYTES,
  scoreStudents,
  toImportRows,
  validateExcelFile,
} from './tests-map.js';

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
      { rowNumber: 3, rawIdentifier: 'Nomaʼlum', reason: 'NOT_FOUND' },
      { rowNumber: 5, rawIdentifier: 'Xato ball', reason: 'INVALID_SCORE' },
    ],
  };

  it('toImportRows: har bir qator turi (matched, fuzzy, not_found, bad_score) qator bo‘yicha tartiblangan', () => {
    const decisions = new Map<number, 'accept' | 'reject'>([[4, 'accept']]);
    const rows = toImportRows(preview, decisions);

    expect(rows).toHaveLength(4);
    expect(rows[0]).toMatchObject({ row: 2, kind: 'matched', name: 'Ali Valiyev', score: 35 });
    expect(rows[1]).toMatchObject({ row: 3, kind: 'not_found', raw: 'Nomaʼlum' });
    expect(rows[2]).toMatchObject({
      row: 4,
      kind: 'fuzzy',
      raw: 'Madina A.',
      suggestion: 'Madina Aliyeva',
      score: 32,
      decision: 'accept',
    });
    expect(rows[3]).toMatchObject({ row: 5, kind: 'bad_score', raw: 'Xato ball' });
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

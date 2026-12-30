import type { ExcelImportView } from '@lg/contracts';

const NAMES = [
  'Aliyev Ali',
  'Karimova Zilola',
  'Rahimov Jasur',
  'Toshmatova Nodira',
  'Usmonov Bekzod',
  'Yusupova Madina',
];

/** Botga tashlangan fayl (T-586): 6 kishi topildi, ikkitasi tasdiqlanadi, ikkitasi saqlanmaydi. */
export const EXCEL_VIEW: ExcelImportView = {
  id: '0195e7a0-0000-7000-8000-000000000001',
  status: 'pending',
  kind: 'marks',
  fileName: 'natija.xlsx',
  rowCount: 9,
  title: 'Kimyo 21-dekabr',
  date: '2026-12-21',
  questionCount: 30,
  maxScore: 30,
  groups: [{ id: 'g1', name: '9-A kimyo' }],
  groupOptions: [
    { id: 'g1', name: '9-A kimyo', count: 6 },
    { id: 'g2', name: '9-B kimyo', count: 1 },
  ],
  needs: null,
  keyTests: [],
  notes: [],
  average: 61,
  best: 90,
  preview: {
    matched: NAMES.map((studentName, i) => ({
      rowNumber: i + 2,
      studentId: `s${i}`,
      studentName,
      studentCode: 101 + i,
      matchType: 'code',
      score: 27 - i * 3,
      sectionScores: [],
    })),
    suggested: [
      {
        rowNumber: 9,
        rawIdentifier: 'Salimov Ozod',
        score: 18,
        sectionScores: [],
        suggestedStudentId: 's9',
        suggestedStudentName: 'Salimov Ozodbek',
        suggestedStudentCode: 109,
        similarity: 0.9,
        why: 'name',
      },
      {
        rowNumber: 10,
        rawIdentifier: 'Hakimova Lola',
        score: 22,
        sectionScores: [],
        suggestedStudentId: 's10',
        suggestedStudentName: 'Hakimova Lola',
        suggestedStudentCode: 110,
        similarity: 1,
        why: 'group',
        groupName: '9-B kimyo',
      },
    ],
    unmatched: [
      {
        rowNumber: 11,
        rawIdentifier: 'Nomaʼlum Oʻquvchi',
        reason: 'STUDENT_NOT_FOUND',
        value: '12',
      },
      { rowNumber: 12, rawIdentifier: 'Ketmonov Anvar', reason: 'ARCHIVED', value: '15' },
    ],
  },
  testId: null,
  duplicateOf: null,
};

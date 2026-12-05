import { describe, expect, it } from 'vitest';
import { MAX_TEST_SCORE, parseNewTest } from './test-create.js';
import { sectionIssues } from '@lg/ui-core';

describe('parseNewTest (MT-07a, CreateTestRequest)', () => {
  it('nomni qirqadi va maks. ballni son qiladi', () => {
    expect(parseNewTest('  Unit 5 ', '2026-11-16', '40')).toEqual({
      title: 'Unit 5',
      date: '2026-11-16',
      maxScore: 40,
      sections: [],
    });
  });

  it.each([
    ['', '2026-11-16', '40'],
    ['   ', '2026-11-16', '40'],
    ['x'.repeat(121), '2026-11-16', '40'],
    ['Test', '2026-11-16', '0'],
    ['Test', '2026-11-16', ''],
    ['Test', '2026-11-16', String(MAX_TEST_SCORE + 1)],
    ['Test', '', '40'],
  ])('notoʻgʻri kiritish → null (%s, %s, %s)', (title, date, max) => {
    expect(parseNewTest(title, date, max)).toBeNull();
  });
});

describe('T-302: boʻlimlar (FR-GRD-3, BR-34)', () => {
  const row = (key: number, name: string, max: string) => ({ key, name, max });

  it('boʻlim boʻlsa maks. ball — yigʻindi (kiritilgan maks. eʼtiborsiz)', () => {
    expect(
      parseNewTest('Mock', '2026-11-16', '999', [
        row(1, ' Reading ', '40'),
        row(2, 'Listening', '40'),
      ]),
    ).toEqual({
      title: 'Mock',
      date: '2026-11-16',
      maxScore: 80,
      sections: [
        { name: 'Reading', maxScore: 40 },
        { name: 'Listening', maxScore: 40 },
      ],
    });
  });

  it.each([
    ['boʻsh nom', [row(1, '', '10')]],
    ['takror nom (katta-kichik harf)', [row(1, 'Reading', '10'), row(2, 'reading', '5')]],
    ['nol ball', [row(1, 'A', '0')]],
    ['boʻsh ball', [row(1, 'A', '')]],
    ['yigʻindi chegaradan oshadi', [row(1, 'A', String(MAX_TEST_SCORE)), row(2, 'B', '1')]],
  ])('%s → null', (_n, rows) => {
    expect(parseNewTest('Mock', '2026-11-16', '', rows)).toBeNull();
  });

  it('sectionIssues — qaysi maydon xato', () => {
    expect(sectionIssues([row(1, 'A', '5'), row(2, 'a', 'x')], 100)).toEqual([
      { name: false, max: false },
      { name: true, max: true },
    ]);
  });
});

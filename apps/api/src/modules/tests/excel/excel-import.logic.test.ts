import { describe, expect, it } from 'vitest';
import type { ScoreFile } from '../score-file/index.js';
import { dateIn, majority, maxScoreFor, nameOf } from './excel-import.logic.js';

const TODAY = '2026-12-30';
const file = (over: Partial<ScoreFile> = {}): ScoreFile => ({
  rows: [],
  exam: null,
  heading: null,
  maxScore: null,
  questions: null,
  variantKeyMissing: false,
  totalMismatch: 0,
  ...over,
});

describe('T-586 test nomi va sanasi', () => {
  it('avval «Exam» ustuni, keyin fayl nomi, keyin sarlavha', () => {
    expect(nameOf(file({ exam: '21-dekabr' }), 'Reports.xlsx', TODAY)).toEqual({
      title: '21-dekabr',
      date: '2026-12-21',
    });
    expect(nameOf(file({ heading: 'Alkanlar' }), 'Book1.xlsx', TODAY).title).toBe('Alkanlar');
    expect(nameOf(file(), 'Kimyo_blok (2).xlsx', TODAY)).toEqual({
      title: 'Kimyo blok',
      date: TODAY,
    });
  });
  it('kelajakdagi kun — oʻtgan yilniki', () => {
    expect(dateIn('Sinov 31-dekabr', TODAY)).toBe('2025-12-31');
    expect(dateIn('Sinov', TODAY)).toBeNull();
  });
});

describe('T-586 guruh va eng yuqori ball', () => {
  const vote = (id: string, count: number) => ({ id, name: id, count });
  it('aniq koʻpchilik boʻlsa — oʻsha guruh, aks holda soʻraladi', () => {
    expect(majority([vote('a', 31), vote('b', 3)])).toEqual(['a']);
    expect(majority([vote('a', 10), vote('b', 8)])).toEqual([]);
    expect(majority([])).toEqual([]);
  });
  it('fayldagi ball 100 dan oshsa — 189, undan ham oshsa — eng kattasi', () => {
    const rows = (num: number) =>
      [{ score: { num, text: String(num) } }] as unknown as ScoreFile['rows'];
    expect(maxScoreFor(file({ rows: rows(82) }))).toEqual({ value: 100, guessed: true });
    expect(maxScoreFor(file({ rows: rows(150) }))).toEqual({ value: 189, guessed: true });
    expect(maxScoreFor(file({ rows: rows(240) }))).toEqual({ value: 240, guessed: true });
    expect(maxScoreFor(file({ maxScore: 50 }))).toEqual({ value: 50, guessed: false });
  });
});

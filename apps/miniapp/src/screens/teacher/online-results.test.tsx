import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { OnlineResults } from './online-results.js';

afterEach(cleanup);

const row = (id: string, name: string, percentage: number, score: number) => ({
  id,
  testId: 't',
  studentId: id,
  studentName: name,
  score,
  percentage,
  sectionScores: [],
  version: 1,
  createdAt: '',
  updatedAt: '',
});

describe('F-07 natijalar', () => {
  it('foiz boʻyicha tartib va oʻrtacha', () => {
    render(<OnlineResults results={[row('1', 'Ali', 40, 2), row('2', 'Vali', 80, 4)]} />);
    expect(screen.getByText('Oʻrtacha: 60% · 2 ta oʻquvchi')).toBeTruthy();
    const names = screen.getAllByText(/Ali|Vali/u).map((e) => e.textContent);
    expect(names).toEqual(['Vali', 'Ali']);
  });
  it('boʻsh', () => {
    render(<OnlineResults results={[]} />);
    expect(screen.getByText('Hali natija yoʻq')).toBeTruthy();
  });
});

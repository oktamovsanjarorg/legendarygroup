import type { TestResultItem } from '@lg/contracts';
import { miniappMessages as t } from '@lg/i18n';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { averageOf, OnlineResults } from './online-results.js';

afterEach(cleanup);
const m = t.onlineTeacher;

const row = (id: string, name: string, percentage: number, score: number): TestResultItem => ({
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
const show = (over: Partial<Parameters<typeof OnlineResults>[0]>) =>
  render(<OnlineResults results={undefined} failed={false} onRetry={() => undefined} {...over} />);

describe('F-07, T-555 «Topshirganlar»', () => {
  it('foiz boʻyicha tartib; teng natija — teng oʻrin', () => {
    show({
      results: [row('1', 'Ali', 40, 2), row('2', 'Vali', 80, 4), row('3', 'Sami', 80, 4)],
    });
    expect(screen.getAllByRole('listitem').map((x) => x.textContent)).toEqual([
      '1VVali4 ball80%',
      '1SSami4 ball80%',
      '3AAli2 ball40%',
    ]);
  });

  it('oʻrtacha 0,1 gacha; natija yoʻq — son oʻrniga chiziqcha uchun null', () => {
    expect(averageOf([row('1', 'Ali', 50, 1), row('2', 'Vali', 83.33, 2)])).toBe(66.7);
    expect(averageOf([])).toBeNull();
  });

  it('boʻsh, yuklanmoqda va xato holatlari', async () => {
    show({ results: [] });
    expect(screen.getByText(m.nobodyDone)).toBeTruthy();
    cleanup();
    show({});
    expect(screen.getByRole('status')).toBeTruthy();
    cleanup();
    const onRetry = vi.fn();
    show({ failed: true, onRetry });
    expect(screen.queryByText(m.nobodyDone)).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: t.states.retry }));
    expect(onRetry).toHaveBeenCalledOnce();
  });
});

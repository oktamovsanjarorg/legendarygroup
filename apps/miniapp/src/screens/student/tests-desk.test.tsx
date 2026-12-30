import type { MyOnlineTestItem } from '@lg/contracts';
import { miniappMessages as t } from '@lg/i18n';
import { TelegramProvider } from '@lg/ui-tg';
import { createFakeWebApp } from '@lg/ui-tg/testing';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import type { StudentTests } from '../../data/student-tests.js';
import { StudentTestsDesk } from './tests-desk.js';

afterEach(cleanup);

const paper = (testId: string, title: string, percent: number, date: string) => ({
  paper: { testId, title, date, percent },
  date,
});

const tests: StudentTests = {
  open: [] as MyOnlineTestItem[],
  scheduled: [],
  done: [paper('a', 'Lugʻat', 82, '2026-12-18'), paper('b', 'Reading', 70, '2026-12-08')],
};

const titles = () =>
  screen
    .getAllByRole('row')
    .slice(1)
    .map((r) => r.textContent.match(/Lugʻat|Reading/)?.[0]);

it('M-STU-06 kompyuterda: oʻrtacha va eng yaxshi natija, ustun nomi bilan tartib', () => {
  render(
    <TelegramProvider webApp={createFakeWebApp()}>
      <StudentTestsDesk tests={tests} nowMs={Date.parse('2026-12-30')} onOpen={vi.fn()} />
    </TelegramProvider>,
  );
  expect(screen.getByText(t.deskPages.tests.average).previousSibling?.textContent).toBe('76%');
  expect(titles()).toEqual(['Lugʻat', 'Reading']);
  fireEvent.click(screen.getByRole('button', { name: t.deskPages.tests.score }));
  fireEvent.click(screen.getByRole('button', { name: t.deskPages.tests.score }));
  expect(titles()).toEqual(['Reading', 'Lugʻat']);
});

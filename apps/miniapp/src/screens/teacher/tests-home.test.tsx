import type { TeacherTestItem } from '@lg/contracts';
import { miniappMessages as t } from '@lg/i18n';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { TestsHomeView } from './tests-home.js';
import { TEST_ITEMS, TESTS_NOW } from './tests-mock.js';

const h = t.testsHub;
afterEach(cleanup);

const show = (over: Partial<Parameters<typeof TestsHomeView>[0]> = {}) => {
  const onOpen = vi.fn<(x: TeacherTestItem) => void>();
  render(
    <TestsHomeView
      tests={TEST_ITEMS}
      nowMs={TESTS_NOW}
      onNew={() => undefined}
      onOpen={onOpen}
      {...over}
    />,
  );
  return onOpen;
};
const titles = () => screen.getAllByRole('heading', { level: 2 }).map((x) => x.textContent);

describe('T-555 «Testlar» roʻyxati', () => {
  it('boʻlimlar tartibi: ochiq karta, ball kiritilmagan, yuborilmagan, tugagan', async () => {
    const onOpen = show();
    expect(titles()).toEqual([h.noScores, h.unsent, h.finished]);
    await userEvent.click(screen.getByRole('button', { name: /5-mavzu.*31 tadan 19 tasi/u }));
    expect(onOpen.mock.lastCall?.[0].id).toBe('t1');
    await userEvent.click(screen.getByRole('button', { name: /Yanvar kirish.*Ball kiritish/u }));
    expect(onOpen.mock.lastCall?.[0].id).toBe('t5');
    expect(screen.getByText('74%')).toBeTruthy();
  });

  it('«Ochiq» va «Tugagan» tugmalari; bunday test yoʻq boʻlsa aytiladi', async () => {
    show({ tests: TEST_ITEMS.filter((x) => x.state !== 'closed') });
    await userEvent.click(screen.getByRole('radio', { name: 'Ochiq 1' }));
    expect(screen.getByText('5-mavzu: kasrlar')).toBeTruthy();
    expect(screen.queryByText(h.unsent)).toBeNull();
    await userEvent.click(screen.getByRole('radio', { name: 'Tugagan 0' }));
    expect(screen.getByText(h.emptyFilter)).toBeTruthy();
  });

  it('ikkinchi ochiq test roʻyxatda soni bilan', () => {
    const [first] = TEST_ITEMS;
    if (!first) throw new Error('namuna yoʻq');
    show({ tests: [first, { ...first, id: 'x', title: 'Ikkinchi', closesAt: null }] });
    expect(titles()).toEqual([h.otherOpen]);
    expect(screen.getByText('19/31')).toBeTruthy();
  });

  it('xodimda guruh boʻyicha tanlash; ustozda bu tanlov yoʻq', async () => {
    show();
    expect(screen.queryByLabelText(h.group)).toBeNull();
    cleanup();
    show({ groupFilter: true });
    await userEvent.selectOptions(screen.getByLabelText(h.group), '10-B');
    expect(screen.getByRole('radio', { name: 'Ochiq 0' })).toBeTruthy();
    expect(screen.getByRole('radio', { name: 'Tugagan 2' })).toBeTruthy();
    expect(screen.queryByText('6-mavzu: foizlar')).toBeNull();
  });
});

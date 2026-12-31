import { miniappMessages as t, resultsMessages as r } from '@lg/i18n';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AttentionView } from './screens/results/attention.js';
import { attentionMock } from './screens/results/results-mock.js';
import { DiscountsView } from './screens/staff/discounts.js';
import { PeopleView } from './screens/staff/people.js';

afterEach(cleanup);

const names = () =>
  within(screen.getByRole('table'))
    .getAllByRole('row')
    .slice(1)
    .map((row) => row.querySelector('td button span span:last-child')?.textContent);

describe('Kompyuterdagi roʻyxat jadvallari (T-607)', () => {
  it('chegirmalar: ustun nomi bosilsa tartiblanadi, qator ochiladi', () => {
    const onOpen = vi.fn();
    const item = { studentId: 's1', group: 'B1', reason: null, by: null };
    render(
      <DiscountsView
        items={[
          { ...item, enrollmentId: 'e1', student: 'Sardor', percent: 10 },
          { ...item, enrollmentId: 'e2', student: 'Aziza', percent: 25 },
        ]}
        onOpen={onOpen}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: t.deskPages.lists.discount }));
    expect(names()).toEqual(['Aziza', 'Sardor']);
    fireEvent.click(screen.getByText('Sardor'));
    expect(onOpen).toHaveBeenCalledWith(expect.objectContaining({ enrollmentId: 'e1' }));
  });

  it('xodimlar: «qoʻshish» sarlavha qatorida', () => {
    const onAdd = vi.fn();
    render(<PeopleView items={[]} meId="u1" groups={new Map()} onOpen={vi.fn()} onAdd={onAdd} />);
    fireEvent.click(screen.getByRole('button', { name: t.staffPeople.addLabel }));
    expect(onAdd).toHaveBeenCalled();
  });

  it('eʼtibor: «Botga yuborish» sarlavha qatorida', () => {
    const onSend = vi.fn();
    const step = vi.fn();
    render(
      <AttentionView
        data={attentionMock}
        period={{
          period: '2026-11',
          current: '2026-11',
          span: 1,
          day: '2026-11-16',
          today: '2026-11-16',
          onStep: step,
          onSpan: step,
          onDay: step,
        }}
        file={{ busy: false, onSend }}
        onStudent={vi.fn()}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: r.ui.botSoft }));
    expect(onSend).toHaveBeenCalled();
  });
});

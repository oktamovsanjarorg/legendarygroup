import { miniappMessages as t } from '@lg/i18n';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { type RosterStudent, ROSTER_START, rosterView } from '../../data/student-roster.js';
import { type StudentListViewProps, StudentListView } from './student-list.js';

afterEach(cleanup);

const student = (id: string, name: string, group: string): RosterStudent => ({
  id,
  code: `LG-${id}`,
  name,
  phones: ['+998901112233'],
  groups: [{ id: group, name: group }],
  course: null,
  frozen: false,
  archived: false,
  onBot: false,
  parentOnBot: id === 'a',
});

const students = [student('a', 'Anvar Aliyev', 'B1'), student('b', 'Zarina Umarova', 'A1')];
const debts = new Map([['b', { amount: 500_000n, days: 3 }]]);

function show(over: Partial<StudentListViewProps> = {}) {
  render(
    <StudentListView
      table
      filters={ROSTER_START}
      view={rosterView({ students, debts, byPhone: new Set(), fans: [] }, ROSTER_START)}
      fans={[]}
      debts={debts}
      onDebts={vi.fn()}
      absent={new Map()}
      counts={undefined}
      elsewhere={0}
      refreshing={false}
      onFilters={vi.fn()}
      onOpen={vi.fn()}
      {...over}
    />,
  );
}

const names = () =>
  screen
    .getAllByRole('row')
    .slice(1)
    .map((r) => r.querySelector('button')?.textContent ?? '');

describe('MS-04 kompyuter jadvali', () => {
  it('ustun nomi bosilsa tartiblanadi, yana bosilsa — teskari', () => {
    show();
    expect(names()[0]).toContain('Anvar');
    const debt = screen.getByRole('button', { name: t.deskTables.debtSum });
    fireEvent.click(debt);
    expect(names()[0]).toContain('Zarina');
    fireEvent.click(debt);
    expect(names()[0]).toContain('Anvar');
  });

  it('qator bosilsa oʻquvchi ochiladi; «ulash» qatorni ochmaydi', () => {
    const onOpen = vi.fn();
    const onInvite = vi.fn();
    show({ onOpen, onInvite });
    fireEvent.click(
      screen.getByRole('button', {
        name: t.students.inviteLabel.replace('{name}', 'Zarina Umarova'),
      }),
    );
    expect(onInvite).toHaveBeenCalledOnce();
    expect(onOpen).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText('Anvar Aliyev'));
    expect(onOpen).toHaveBeenCalledOnce();
  });

  it('qarzni koʻrish ruxsati yoʻq — qarz ustuni ham, belgisi ham chiqmaydi', () => {
    show({ debts: 'denied' });
    expect(screen.queryByText(t.deskTables.debtSum)).toBeNull();
    expect(screen.queryByText('500 000')).toBeNull();
  });
});

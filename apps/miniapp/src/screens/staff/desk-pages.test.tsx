import { miniappMessages as t } from '@lg/i18n';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { groupMonth } from '../../data/group-month.js';
import { debtTable, revenueTable } from '../../data/report-tables.js';
import { RosterTable } from '../common/roster-table.js';
import { PayrollView } from './payroll.js';
import { ReportTableView } from './report-table.js';

afterEach(cleanup);

/** Jadval qatorlarining birinchi katagi — koʻrinish tartibida. */
// Tor joyda yashirinadigan ustunlar nom ostida takrorlanadi — faqat nomning oʻzi olinadi.
const firstCells = () =>
  screen
    .getAllByRole('row')
    .slice(1)
    .map((r) => {
      const cell = r.querySelector('td');
      return (cell?.querySelector('span')?.firstElementChild ?? cell)?.textContent ?? '';
    });

const sortBy = (head: string) =>
  fireEvent.click(within(screen.getByRole('columnheader', { name: head })).getByRole('button'));

const teacher = (id: string, name: string, [earned, given, left]: [string, string, string]) => ({
  teacherId: id,
  teacherName: name,
  totalNet: left,
  earned,
  extras: '0',
  advances: '0',
  balance: { accrued: earned, given, left },
  payouts: [],
  items: [],
});

describe('Kompyuterdagi 2-qism sahifalari', () => {
  it('BR-50: oyliklar jadvali — eng katta qoldiq birinchi, jami pastda', () => {
    const run = {
      status: 'draft',
      generatedAt: null,
      balance: { accrued: '700000', given: '100000', left: '600000' },
      teachers: [
        teacher('a', 'Aliyeva Nodira', ['200000', '0', '200000']),
        teacher('b', 'Boboyev Sardor', ['500000', '100000', '400000']),
      ],
    };
    const onTeacher = vi.fn();
    render(
      <PayrollView
        desk
        run={run as never}
        phase="open"
        period="2026-12"
        today="2026-12-30"
        canApprove
        busy={false}
        onStep={vi.fn()}
        onAction={vi.fn()}
        onTeacher={onTeacher}
        onContracts={vi.fn()}
        onAdvances={vi.fn()}
        onAdjust={vi.fn()}
      />,
    );
    const rows = firstCells();
    expect(rows[0]).toContain('Boboyev Sardor');
    expect(rows.at(-1)).toBe(t.deskPages.total);
    const foot = screen.getAllByRole('row').at(-1)?.textContent?.replace(/\s/g, ' ');
    expect(foot).toContain('700 000');
    expect(foot).toContain('600 000');
    sortBy(t.deskPages.payroll.teacher);
    expect(firstCells()[0]).toContain('Aliyeva Nodira');
    fireEvent.click(screen.getByRole('button', { name: /Aliyeva/ }));
    expect(onTeacher).toHaveBeenCalledWith('a');
  });

  it('tushum jadvali: summa boʻyicha, nom bosilsa — nom boʻyicha', () => {
    const items = [
      { id: '1', name: 'Ingliz B1', totalRevenue: '100000', paymentCount: 1, studentCount: 1 },
      { id: '2', name: 'Matematika', totalRevenue: '900000', paymentCount: 3, studentCount: 2 },
    ];
    render(
      <ReportTableView
        label="x"
        table={revenueTable(items as never, (i) => i.name, 'group')}
        onStudent={vi.fn()}
      />,
    );
    expect(firstCells()).toEqual(['Matematika', 'Ingliz B1']);
    expect(screen.getByText('90%')).toBeDefined();
    sortBy(t.staffReports.by.group);
    expect(firstCells()).toEqual(['Ingliz B1', 'Matematika']);
  });

  it('qarzdorlik jadvali: kechikkan kun soni boʻyicha tartib, qator — oʻquvchiga', () => {
    const debtors = [
      { studentId: 's1', studentName: 'Ali', groupName: 'A', daysOverdue: 9, debt: '500000' },
      { studentId: 's2', studentName: 'Vali', groupName: 'B', daysOverdue: 40, debt: '100000' },
    ];
    const onStudent = vi.fn();
    render(
      <ReportTableView label="x" table={debtTable({ debtors } as never)} onStudent={onStudent} />,
    );
    expect(firstCells()).toEqual(['Ali', 'Vali']);
    sortBy(t.deskPages.report.late);
    expect(firstCells()).toEqual(['Vali', 'Ali']);
    fireEvent.click(screen.getByRole('button', { name: 'Vali' }));
    expect(onStudent).toHaveBeenCalledWith('s2');
  });

  it('guruh oyi: bekor qilingan va kelgusi dars sanalmaydi, foiz belgilanganlardan', () => {
    const month = groupMonth(
      {
        groupId: 'g',
        lessons: [
          { id: 'l1', date: '2026-12-02', startTime: '09:00', cancelled: false },
          { id: 'l2', date: '2026-12-04', startTime: '09:00', cancelled: true },
          { id: 'l3', date: '2026-12-07', startTime: '09:00', cancelled: false },
          { id: 'l4', date: '2026-12-31', startTime: '09:00', cancelled: false },
        ],
        students: [],
        marks: [{ lessonId: 'l1', studentId: 's', status: 'absent' }],
      },
      '2026-12-30',
    );
    expect(month.days.map((d) => d.id)).toEqual(['l1', 'l3']);
    expect(month.of('s')).toEqual({ marks: ['absent', 'none'], rate: 0 });
    expect(month.of('boshqa').rate).toBeNull();
  });

  it('BR-33: ustoz jadvalida qarz ustuni yoʻq', () => {
    render(
      <RosterTable
        days={[]}
        today="2026-12-30"
        debt={false}
        grade={false}
        rows={[{ id: 's', name: 'Ali', month: undefined, bot: true }]}
        onStudent={vi.fn()}
        emptyText="—"
      />,
    );
    expect(screen.queryByRole('columnheader', { name: t.deskTables.debtSum })).toBeNull();
  });
});

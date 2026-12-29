import { miniappMessages as t } from '@lg/i18n';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AttendanceCalendar } from './calendar.js';
import { MarkDot, MarkGrid, type MarkKind } from './mark-dot.js';

afterEach(cleanup);
const KINDS: readonly MarkKind[] = ['present', 'absent', 'late', 'excused', 'none'];

describe('Davomat belgisi — dumaloq (egasi, 2026-12-29)', () => {
  it('hamma holat dumaloq va nomi bor; K va S harf bilan', () => {
    for (const kind of KINDS) render(<MarkDot kind={kind} label={kind} />);
    for (const kind of KINDS)
      expect(screen.getByRole('img', { name: kind }).className).toContain('rounded-full');
    expect(screen.getByRole('img', { name: 'late' }).textContent).toBe('K');
    expect(screen.getByRole('img', { name: 'excused' }).textContent).toBe('S');
  });

  it('qatorda har kun — tugma: sana va holati oʻqiladi, bosilsa oʻsha dars tanlanadi', () => {
    const onPick = vi.fn();
    const days = [
      { id: 'a', day: 12, date: '12-dekabr', kind: 'late' as const },
      { id: 'b', day: 15, date: '15-dekabr', kind: 'none' as const },
    ];
    render(<MarkGrid days={days} picked="a" onPick={onPick} />);
    const late = screen.getByRole('button', { name: `12-dekabr: ${t.attendance.lateShort}` });
    expect(late.getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(screen.getByRole('button', { name: `15-dekabr: ${t.attendanceMark.none}` }));
    expect(onPick).toHaveBeenCalledWith('b');
  });

  it('oylik kalendar ham shu belgini ishlatadi', () => {
    render(<AttendanceCalendar offset={0} daysInMonth={30} marks={{ 4: 'excused' }} />);
    const cell = screen.getByLabelText(`4: ${t.attendance.excused}`);
    expect(cell.querySelector('.rounded-full')?.textContent).toBe('S');
  });
});

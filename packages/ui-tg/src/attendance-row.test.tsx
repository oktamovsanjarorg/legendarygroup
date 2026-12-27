import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AttendanceRow } from './attendance-row.js';

afterEach(cleanup);

describe('AttendanceRow (MT-02, FR-ATT-1/2)', () => {
  it('qator bosilsa — holat almashadi; baho katagi va qalam holatga tegmaydi', () => {
    const onToggle = vi.fn();
    render(
      <AttendanceRow
        name="Ali"
        mark={{ kind: 'present' }}
        onToggle={onToggle}
        field={<input aria-label="baho" />}
        action={<button type="button">izoh</button>}
      />,
    );
    fireEvent.click(screen.getByLabelText('baho'));
    fireEvent.click(screen.getByText('izoh'));
    expect(onToggle).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Ali: Keldi' }));
    expect(onToggle).toHaveBeenCalledOnce();
  });

  it('holat matn bilan (faqat rang emas), sababi ism tagida', () => {
    render(
      <AttendanceRow
        name="Vali"
        mark={{ kind: 'absent' }}
        note="Kasal, onasi aytdi"
        onToggle={vi.fn()}
      />,
    );
    expect(screen.getByRole('button', { name: 'Vali: Kelmadi' })).toBeTruthy();
    expect(screen.getByText('Kelmadi')).toBeTruthy();
    expect(screen.getByText('Kasal, onasi aytdi')).toBeTruthy();
  });

  it('qulflangan — bosib boʻlmaydi', () => {
    render(<AttendanceRow name="Ali" mark={{ kind: 'present' }} disabled onToggle={vi.fn()} />);
    expect(screen.getByRole('button', { name: 'Ali: Keldi' })).toHaveProperty('disabled', true);
  });
});

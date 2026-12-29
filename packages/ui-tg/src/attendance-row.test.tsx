import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AttendanceRow } from './attendance-row.js';
import { BottomSheet } from './bottom-sheet.js';

afterEach(cleanup);

describe('AttendanceRow (MT-02, FR-ATT-1/2)', () => {
  it('✓/✕ — belgi, ism — izoh oynasi; baho katagi ikkalasiga ham tegmaydi', () => {
    const onToggle = vi.fn();
    const onName = vi.fn();
    render(
      <AttendanceRow
        name="Ali"
        mark={{ kind: 'present' }}
        onToggle={onToggle}
        onName={onName}
        nameHint="izoh yozish"
        field={<input aria-label="baho" />}
      />,
    );
    fireEvent.click(screen.getByLabelText('baho'));
    expect(onToggle).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Ali: Keldi' }));
    expect(onToggle).toHaveBeenCalledOnce();
    expect(onName).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: /izoh yozish/ }));
    expect(onName).toHaveBeenCalledOnce();
  });

  it('holat ekran oʻquvchisiga matn bilan, sababi ism tagida; ism bosilmaydi', () => {
    render(
      <AttendanceRow
        name="Vali"
        mark={{ kind: 'absent' }}
        note="Kasal, onasi aytdi"
        onToggle={vi.fn()}
      />,
    );
    expect(screen.getAllByRole('button')).toEqual([
      screen.getByRole('button', { name: 'Vali: Kelmadi' }),
    ]);
    expect(screen.getByText('Kasal, onasi aytdi')).toBeTruthy();
  });

  it('BR-30: qulflangan — bosib boʻlmaydi; belgisi yoʻq — «Belgilanmagan»', () => {
    const { rerender } = render(
      <AttendanceRow name="Ali" mark={{ kind: 'present' }} locked onToggle={vi.fn()} />,
    );
    expect(screen.getByRole('button', { name: 'Ali: Keldi' })).toHaveProperty('disabled', true);
    rerender(
      <AttendanceRow name="Ali" mark={{ kind: 'present' }} locked unmarked onToggle={vi.fn()} />,
    );
    expect(screen.getByRole('button', { name: 'Ali: Belgilanmagan' })).toBeTruthy();
  });
});

describe('BottomSheet', () => {
  it('fon va Esc yopadi, ichini bosish — yoʻq', () => {
    const onClose = vi.fn();
    render(
      <BottomSheet label="Ali" onClose={onClose}>
        <p>ichi</p>
      </BottomSheet>,
    );
    fireEvent.click(screen.getByText('ichi'));
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.keyDown(window, { key: 'Escape' });
    fireEvent.click(screen.getByRole('dialog').parentElement!);
    expect(onClose).toHaveBeenCalledTimes(2);
  });
});

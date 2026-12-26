import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CheckItem } from './check-item.js';

afterEach(cleanup);

describe('CheckItem', () => {
  it('butun qator — checkbox; holati ekran oʻquvchiga aytiladi', () => {
    const onToggle = vi.fn();
    render(<CheckItem checked={false} title="9-A" subtitle="16 oʻquvchi" onToggle={onToggle} />);
    const row = screen.getByRole('checkbox', { name: /9-A/u });
    expect(row.getAttribute('aria-checked')).toBe('false');
    fireEvent.click(row);
    expect(onToggle).toHaveBeenCalledOnce();
  });

  it('disabled — belgilangan holda turadi, bosilmaydi', () => {
    const onToggle = vi.fn();
    render(<CheckItem checked disabled title="Madina" onToggle={onToggle} />);
    const row = screen.getByRole('checkbox', { name: 'Madina' });
    expect(row.getAttribute('aria-checked')).toBe('true');
    fireEvent.click(row);
    expect(onToggle).not.toHaveBeenCalled();
  });
});

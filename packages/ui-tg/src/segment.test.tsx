import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Chips, Segment } from './segment.js';
import { Sheet } from './sheet.js';

afterEach(cleanup);

const options = [
  { value: 'all', label: 'Hammasi' },
  { value: 'debt', label: 'Qarzdor' },
] as const;

describe('Segment', () => {
  it('tanlangan tab belgilangan; boshqasi bosilsa — oʻzgaradi, oʻzi bosilsa — yoʻq', async () => {
    const onChange = vi.fn();
    render(<Segment label="Boʻlim" value="all" options={options} onChange={onChange} />);
    expect(screen.getByRole('tablist', { name: 'Boʻlim' })).toBeTruthy();
    expect(screen.getByRole('tab', { name: 'Hammasi' }).getAttribute('aria-selected')).toBe('true');
    await userEvent.click(screen.getByRole('tab', { name: 'Hammasi' }));
    expect(onChange).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('tab', { name: 'Qarzdor' }));
    expect(onChange).toHaveBeenCalledWith('debt');
  });
});

describe('Chips', () => {
  it('bittasi tanlanadi (radio); bosiladigan joy 44 px', async () => {
    const onChange = vi.fn();
    render(<Chips label="Filtr" value="debt" options={options} onChange={onChange} />);
    const on = screen.getByRole('radio', { name: 'Qarzdor' });
    expect(on.getAttribute('aria-checked')).toBe('true');
    expect(on.className).toContain('min-h-11');
    await userEvent.click(screen.getByRole('radio', { name: 'Hammasi' }));
    expect(onChange).toHaveBeenCalledWith('all');
  });
});

describe('Sheet', () => {
  const sheet = (open: boolean, onClose = vi.fn()) => (
    <Sheet open={open} title="Kela olmaydi" closeLabel="Yopish" onClose={onClose}>
      <p>Sababini yozing</p>
    </Sheet>
  );

  it('yopiq — hech narsa; ochiq — sarlavhasi bilan nomlangan oyna', () => {
    const { rerender } = render(sheet(false));
    expect(screen.queryByRole('dialog')).toBeNull();
    rerender(sheet(true));
    expect(screen.getByRole('dialog', { name: 'Kela olmaydi' })).toBeTruthy();
    expect(screen.getByText('Sababini yozing')).toBeTruthy();
  });

  it('fon bosilsa yoki Escape — yopiladi; ichi bosilsa — yoʻq', async () => {
    const onClose = vi.fn();
    render(sheet(true, onClose));
    await userEvent.click(screen.getByText('Sababini yozing'));
    expect(onClose).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: 'Yopish' }));
    await userEvent.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalledTimes(2);
  });
});

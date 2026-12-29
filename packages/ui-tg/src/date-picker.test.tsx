import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DatePicker } from './date-picker.js';
import { MonthSwitch } from './month-switch.js';

afterEach(cleanup);
const day = (name: string) => screen.getByRole<HTMLButtonElement>('button', { name });

describe('DatePicker', () => {
  const props = { value: '2026-12-14', mark: '2026-12-01', min: '2020-01-01', max: '2026-12-26' };

  it('oy kataklari dushanbadan; kelajak kuni bosilmaydi; tanlansa — sana', () => {
    const onChange = vi.fn();
    render(<DatePicker {...props} onChange={onChange} />);
    expect(screen.getByText('Dekabr 2026')).toBeTruthy();
    // 2026-12-01 — seshanba: oldida bitta boʻsh katak (7 ta hafta nomidan keyin)
    const grid = day('1-dekabr').parentElement!;
    expect([...grid.children].indexOf(day('1-dekabr'))).toBe(8);
    expect(day('14-dekabr').getAttribute('aria-pressed')).toBe('true');
    expect(day('26-dekabr').disabled).toBe(false);
    expect(day('27-dekabr').disabled).toBe(true);
    fireEvent.click(day('20-dekabr'));
    expect(onChange).toHaveBeenCalledWith('2026-12-20');
  });

  it('oldingi oy — yil almashadi; chegaradan nariga oʻtilmaydi', () => {
    render(<DatePicker {...props} value="2026-01-05" min="2025-12-10" onChange={vi.fn()} />);
    fireEvent.click(day('Oldingi oy'));
    expect(screen.getByText('Dekabr 2025')).toBeTruthy();
    expect(day('Oldingi oy').disabled).toBe(true);
    expect(day('9-dekabr').disabled).toBe(true);
    expect(day('31-dekabr').disabled).toBe(false);
  });
});

it('MonthSwitch: joriy oydan keyingisi bosilmaydi', () => {
  const onStep = vi.fn();
  render(
    <MonthSwitch
      label="Dekabr"
      prevLabel="Oldingi"
      nextLabel="Keyingi"
      nextDisabled
      onStep={onStep}
    />,
  );
  fireEvent.click(day('Oldingi'));
  expect(onStep).toHaveBeenCalledExactlyOnceWith(-1);
  expect(day('Keyingi').disabled).toBe(true);
});

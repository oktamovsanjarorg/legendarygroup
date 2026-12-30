import { NBSP } from '@lg/i18n';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { MoneyAmount } from './money-amount.js';

afterEach(cleanup);

it('MoneyAmount (MG-06, «Pul»: faqat bigint): katta summa ustiga bosib oʻzgartiriladi', () => {
  const onChange = vi.fn();
  render(<MoneyAmount label="Summa" value={800_000n} hint="Boshqa summa" onChange={onChange} />);
  const input = screen.getByLabelText('Summa');
  expect(input).toHaveProperty('value', `800${NBSP}000`);
  expect(input.getAttribute('inputmode')).toBe('numeric');
  fireEvent.change(input, { target: { value: '1 250 000' } });
  expect(onChange).toHaveBeenLastCalledWith(1_250_000n);
  fireEvent.change(input, { target: { value: '0' } });
  expect(onChange).toHaveBeenLastCalledWith(null);
});

import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { MoneyText } from './money-text.js';

afterEach(cleanup);
/** Boʻsh joy — U+00A0, minus — U+2212. */
const cls = (text: string) =>
  screen.getByText((_, el) => el?.textContent?.replace(/\s/g, ' ') === text, { selector: 'span' })
    .className;

describe('MoneyText', () => {
  it('T-530: qarz — qizil, lekin minussiz', () => {
    render(<MoneyText amount={650_000n} owed />);
    expect(cls('650 000 soʻm')).toContain('text-danger');
  });

  it('manfiy summa minus bilan va qizil; oddiysi — rangsiz', () => {
    render(<MoneyText amount={-50_000n} />);
    expect(cls('−50 000 soʻm')).toContain('text-danger');
    cleanup();
    render(<MoneyText amount={50_000n} />);
    expect(cls('50 000 soʻm')).not.toContain('text-danger');
  });
});

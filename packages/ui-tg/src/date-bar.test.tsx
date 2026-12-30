import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DateBar } from './date-bar.js';
import { MonthPicker, type PickDay } from './month-picker.js';

afterEach(cleanup);
const button = (name: string | RegExp) => screen.getByRole('button', { name });

describe('DateBar (T-566)', () => {
  it('chetida tugma soʻniq, sana bosilsa ochiladi', () => {
    const onPrev = vi.fn();
    const onOpen = vi.fn();
    render(
      <DateBar
        title="Seshanba, 29-dekabr"
        note="oxirgi dars"
        prevLabel="Oldingi"
        nextLabel="Keyingi"
        onPrev={onPrev}
        onOpen={onOpen}
      />,
    );
    expect(button('Keyingi')).toHaveProperty('disabled', true);
    fireEvent.click(button('Oldingi'));
    fireEvent.click(button(/29-dekabr, oxirgi dars/));
    expect([onPrev.mock.calls.length, onOpen.mock.calls.length]).toEqual([1, 1]);
  });
});

describe('MonthPicker (T-566)', () => {
  it('faqat berilgan kunlar bosiladi; hafta dushanbadan', () => {
    const onSelect = vi.fn();
    const days = new Map<string, PickDay>([
      ['2026-12-22', { tone: 'alert', label: '22-dekabr, belgilanmagan' }],
      ['2026-12-29', { tone: 'default', label: '29-dekabr' }],
    ]);
    const { container } = render(
      <MonthPicker month="2026-12" days={days} selected="2026-12-29" onSelect={onSelect} />,
    );
    expect(screen.getAllByRole('button')).toHaveLength(2);
    expect(button('29-dekabr').getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(button(/^22-dekabr/));
    expect(onSelect).toHaveBeenCalledWith('2026-12-22');
    // 1-dekabr 2026 — seshanba: 7 sarlavha, 1 boʻsh katak, 31 kun.
    expect(container.firstElementChild?.childElementCount).toBe(7 + 1 + 31);
  });
});

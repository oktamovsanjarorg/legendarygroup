import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ActionSheet } from './action-sheet.js';
import { BottomSheet } from './bottom-sheet.js';
import { closeTopSheet } from './sheet-back.js';

afterEach(cleanup);

describe('Telegram «Orqaga» va ochiq oyna (T-626)', () => {
  it('oyna yoʻq — hech narsa yopilmaydi, sahifa oʻzi orqaga ketadi', () => {
    expect(closeTopSheet()).toBe(false);
  });

  it('avval ustidagi tasdiqlash, keyin ostidagi oyna yopiladi', () => {
    const under = vi.fn();
    const over = vi.fn();
    const sheet = (ask: boolean) => (
      <BottomSheet label="Toʻlov" onClose={under}>
        <ActionSheet open={ask} title="Ishonch" actions={[]} cancelLabel="Yopish" onClose={over} />
      </BottomSheet>
    );
    const view = render(sheet(false));
    view.rerender(sheet(true));
    expect(closeTopSheet()).toBe(true);
    expect([over.mock.calls.length, under.mock.calls.length]).toEqual([1, 0]);
    view.rerender(sheet(false));
    expect(screen.getAllByRole('dialog')).toHaveLength(1);
    expect(closeTopSheet()).toBe(true);
    expect(under).toHaveBeenCalledTimes(1);
    view.unmount();
    expect(closeTopSheet()).toBe(false);
  });
});

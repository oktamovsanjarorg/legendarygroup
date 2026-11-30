import { miniappMessages as t } from '@lg/i18n';
import { TelegramProvider } from '@lg/ui-tg';
import { createFakeWebApp, type FakeWebApp } from '@lg/ui-tg/testing';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { GroupGradingView, gradingText } from './group-grading.js';

afterEach(cleanup);
const c = t.staffGroups;

const view = (onSave = vi.fn()) => {
  const wa: FakeWebApp = createFakeWebApp();
  render(
    <TelegramProvider webApp={wa}>
      <GroupGradingView
        groupName="ENG-1"
        initial={{ scale: '0_5', kinds: ['homework', 'activity'] }}
        saving={false}
        onSave={onSave}
      />
    </TelegramProvider>,
  );
  return { wa, onSave };
};

describe('MS-12a Baholash sozlamasi (T-183, BR-33, BR-33a)', () => {
  it('guruh qatori matni: shkala va turlar; turlarsiz — oʻchirilgan', () => {
    expect(gradingText({ scale: '0_100', kinds: ['homework'] })).toBe('100 balli · Uy vazifasi');
    expect(gradingText({ scale: '0_5', kinds: [] })).toBe(c.gradingOff);
  });

  it('oʻzgarmasa saqlash tugmasi yoʻq; 100 ballikka oʻtkazilsa — ogohlantirish va saqlash', () => {
    const { wa, onSave } = view();
    expect(wa.MainButton.params.is_visible).toBe(false);
    fireEvent.click(screen.getByRole('radio', { name: '100 balli' }));
    expect(screen.getByRole('status').textContent).toBe(c.rescaleUp);
    expect(wa.MainButton.params.is_visible).toBe(true);
    act(() => wa.MainButton.click());
    expect(onSave).toHaveBeenCalledWith({ scale: '0_100', kinds: ['homework', 'activity'] });
  });

  it('turni oʻchirib-yoqish: tartib saqlanadi; hammasi oʻchsa — izoh', () => {
    const { wa, onSave } = view();
    const hw = screen.getByRole('checkbox', { name: 'Uy vazifasi' });
    fireEvent.click(hw);
    expect(hw.getAttribute('aria-checked')).toBe('false');
    fireEvent.click(screen.getByRole('checkbox', { name: 'Faollik' }));
    expect(screen.getByText(c.gradingOffHint)).toBeTruthy();
    fireEvent.click(hw);
    fireEvent.click(screen.getByRole('checkbox', { name: 'Faollik' }));
    expect(wa.MainButton.params.is_visible).toBe(false);
    fireEvent.click(screen.getByRole('radio', { name: '5 balli' }));
    expect(onSave).not.toHaveBeenCalled();
  });
});

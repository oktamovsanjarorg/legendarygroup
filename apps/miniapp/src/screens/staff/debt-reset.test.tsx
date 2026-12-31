import type { DebtWriteOffPreview } from '@lg/contracts';
import { formatMoney, formatPeriod, miniappMessages as t } from '@lg/i18n';
import { TelegramProvider } from '@lg/ui-tg';
import { createFakeWebApp, type FakeWebApp } from '@lg/ui-tg/testing';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DebtResetView } from './debt-reset.js';

afterEach(cleanup);
const c = t.debtReset;

const PREVIEW: DebtWriteOffPreview = {
  throughPeriod: '2026-11',
  studentCount: 1,
  total: '800000',
  periods: [
    { period: '2026-10', studentCount: 1, amount: '500000' },
    { period: '2026-11', studentCount: 1, amount: '300000' },
  ],
  students: [
    {
      studentId: '01900000-0000-7000-8000-0000000000a1',
      fullName: 'Aliyev Aziz',
      amount: '800000',
    },
  ],
};

const view = (preview = PREVIEW, current = '2026-12') => {
  const onSubmit = vi.fn();
  const onStep = vi.fn();
  const wa: FakeWebApp = createFakeWebApp();
  render(
    <TelegramProvider webApp={wa}>
      <DebtResetView
        period="2026-11"
        current={current}
        onStep={onStep}
        preview={preview}
        busy={false}
        done={null}
        onSubmit={onSubmit}
      />
    </TelegramProvider>,
  );
  return { wa, onSubmit, onStep };
};

describe('MS-36 Hisobni noldan boshlash (T-194, BR-39)', () => {
  it('BR-39: oʻquvchi va oylar boʻyicha summa koʻrinadi; sababsiz tugma yoʻq', () => {
    const { wa } = view();
    expect(screen.getByText('Aliyev Aziz')).toBeTruthy();
    expect(screen.getByText(c.waived.replace('{n}', '1'))).toBeTruthy();
    expect(screen.getByText(c.unchanged)).toBeTruthy();
    expect(wa.MainButton.params.is_visible).toBe(false);
  });

  it('BR-39: sabab → MainButton → ogohlantirish → tasdiq — sabab yuboriladi', () => {
    const { wa, onSubmit } = view();
    fireEvent.change(screen.getByLabelText(c.reason), { target: { value: '  Noldan  ' } });
    expect(wa.MainButton.params.is_visible).toBe(true);
    expect(wa.MainButton.params.text).toBe(c.submit.replace('{amount}', formatMoney(800_000n)));
    act(() => wa.MainButton.click());
    expect(screen.getByText(c.confirmTitle)).toBeTruthy();
    expect(onSubmit).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: c.confirm }));
    expect(onSubmit).toHaveBeenCalledWith('Noldan');
  });

  it('BR-39: qarz yoʻq — boʻsh holat, tugma yoʻq; oy almashtirish ishlaydi', () => {
    const empty = { ...PREVIEW, studentCount: 0, total: '0', periods: [], students: [] };
    const { wa, onStep } = view(empty);
    expect(screen.getByText(c.empty)).toBeTruthy();
    expect(wa.MainButton.params.is_visible).toBe(false);
    fireEvent.click(screen.getByRole('button', { name: t.staffKit.prevMonth }));
    expect(onStep).toHaveBeenCalledWith(-1);
  });

  it('T-527 BR-39: joriy oy tanlansa — alohida ogohlantirish, tasdiqda ham oy aytiladi', () => {
    const { wa, onStep, onSubmit } = view(PREVIEW, '2026-11');
    const month = formatPeriod('2026-11');
    expect(screen.getByRole('alert').textContent).toContain('300');
    fireEvent.click(
      screen.getByRole('button', {
        name: c.usePrevious.replace('{month}', formatPeriod('2026-10')),
      }),
    );
    expect(onStep).toHaveBeenCalledWith(-1);
    fireEvent.change(screen.getByLabelText(c.reason), { target: { value: 'Noldan' } });
    act(() => wa.MainButton.click());
    expect(screen.getByText(c.confirmCurrentTitle.replace('{month}', month))).toBeTruthy();
    expect(screen.queryByRole('button', { name: c.confirm })).toBeNull();
    fireEvent.click(
      screen.getByRole('button', { name: c.confirmCurrent.replace('{month}', month) }),
    );
    expect(onSubmit).toHaveBeenCalledWith('Noldan');
  });

  it('T-527: oʻtgan oy tanlansa — alohida ogohlantirish yoʻq', () => {
    view();
    expect(screen.queryByRole('alert')).toBeNull();
  });
});

import { absenceMessages, miniappMessages as t } from '@lg/i18n';
import { TelegramProvider } from '@lg/ui-tg';
import { createFakeWebApp } from '@lg/ui-tg/testing';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AbsenceView } from './absence.js';
import { ABSENCE_DAYS, ABSENCE_TODAY, CHILD_TABS } from './mock.js';

afterEach(cleanup);
const a = t.absence;
const radio = (name: string | RegExp) => screen.getByRole('radio', { name });

const view = (over: Partial<Parameters<typeof AbsenceView>[0]> = {}) => {
  const wa = createFakeWebApp();
  const onSend = vi.fn();
  render(
    <TelegramProvider webApp={wa}>
      <AbsenceView today={ABSENCE_TODAY} days={ABSENCE_DAYS} onSend={onSend} {...over} />
    </TelegramProvider>,
  );
  return { wa, onSend };
};

describe('MG-08 / M-STU-09 «Darsga kelolmayman» (FR-ATT-7)', () => {
  it('eng yaqin dars tanlangan; sabab bosilsa — bitta teginish bilan yuboriladi', async () => {
    const { wa, onSend } = view({ self: true });
    expect(screen.getByRole('heading', { name: a.titleSelf })).toBeTruthy();
    expect(radio(/^Bugun/).getAttribute('aria-checked')).toBe('true');
    expect(wa.MainButton.params.is_active).toBe(false);
    fireEvent.click(radio(absenceMessages.kinds.sick));
    await waitFor(() => expect(wa.MainButton.params.is_active).toBe(true));
    act(() => wa.MainButton.click());
    expect(onSend).toHaveBeenCalledWith({ date: '2026-11-12', reason: 'Kasal' });
  });

  it('boshqa kun va oʻz soʻzi bilan sabab; boʻsh matn yuborilmaydi', async () => {
    const { wa, onSend } = view();
    fireEvent.click(screen.getByRole('button', { name: a.moreDays }));
    fireEvent.click(radio(/^20-noyabr/));
    fireEvent.click(radio(absenceMessages.kinds.other));
    fireEvent.change(screen.getByLabelText(a.otherReason), { target: { value: '  ' } });
    expect(wa.MainButton.params.is_active).toBe(false);
    fireEvent.change(screen.getByLabelText(a.otherReason), { target: { value: ' Toʻy ' } });
    await waitFor(() => expect(wa.MainButton.params.is_active).toBe(true));
    act(() => wa.MainButton.click());
    expect(onSend).toHaveBeenCalledWith({ date: '2026-11-20', reason: 'Toʻy' });
  });

  it('eng yaqin darsi allaqachon aytilgan — keyingi aytilmagani tanlanadi', () => {
    view({ days: ABSENCE_DAYS.map((d, i) => (i === 0 ? { ...d, reason: 'Kasal' } : d)) });
    expect(radio(/^Ertaga/).getAttribute('aria-checked')).toBe('true');
  });

  it('avval aytilgan kun belgilangan; dars yoʻq — tugma ham yoʻq', () => {
    view();
    expect(screen.getByText(a.said.replace('{reason}', 'Oilaviy sabab'))).toBeTruthy();
    cleanup();
    const { wa } = view({ days: [] });
    expect(screen.getByText(a.noDays)).toBeTruthy();
    expect(wa.MainButton.params.is_visible).toBeFalsy();
  });

  it('bir nechta farzand — almashtirgich; bittada yoki oʻquvchida yoʻq', () => {
    const onSelect = vi.fn();
    view({ childTabs: CHILD_TABS, selected: 'c1', onSelect });
    fireEvent.click(screen.getByText(CHILD_TABS[1]!.name));
    expect(onSelect).toHaveBeenCalledWith('c2');
    cleanup();
    view({ childTabs: CHILD_TABS.slice(0, 1), selected: 'c1', onSelect });
    expect(screen.queryByText(CHILD_TABS[0]!.name)).toBeNull();
  });

  it('yuborilgach — tasdiq, sana va sabab; «Yana bir kunni aytish»', () => {
    const onAgain = vi.fn();
    view({ sent: { date: '2026-11-13', reason: 'Kasal' }, onAgain });
    expect(screen.getByText(a.sent)).toBeTruthy();
    expect(screen.getByText('Ertaga, 13-noyabr. Sababi: Kasal')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: a.again }));
    expect(onAgain).toHaveBeenCalledOnce();
  });
});

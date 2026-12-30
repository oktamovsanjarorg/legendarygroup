import { DEFAULT_NOTICE_SETTINGS } from '@lg/contracts';
import { miniappMessages as t } from '@lg/i18n';
import { TelegramProvider } from '@lg/ui-tg';
import { createFakeWebApp } from '@lg/ui-tg/testing';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { applyNotice } from '../../data/staff-notices.js';
import { diffText } from '../../data/staff-audit.js';
import { fieldLabel } from './audit.js';
import { NoticesView } from './notices.js';
import { settings } from './settings-mock.js';

const n = t.staffNotices;
afterEach(cleanup);
const view = (value = DEFAULT_NOTICE_SETTINGS) => {
  const fns = { onToggle: vi.fn(), onDay: vi.fn() };
  render(
    <TelegramProvider webApp={createFakeWebApp()}>
      <NoticesView value={value} {...fns} />
    </TelegramProvider>,
  );
  return fns;
};
const sw = (name: string) => screen.getByRole('switch', { name });

describe('T-568 (BR-54): «Kimga qanday xabar boradi»', () => {
  it('boshida hammasi yoqilgan; bormaydigan joyda tugma yoʻq', () => {
    view();
    const all = screen.getAllByRole('switch');
    expect(all).toHaveLength(14);
    for (const x of all) expect(x.getAttribute('aria-checked')).toBe('true');
    expect(screen.queryByRole('switch', { name: 'Kechikdi: Oʻquvchi' })).toBeNull();
    expect(screen.getByText('Haftalik, yakshanba')).toBeDefined();
  });

  it('oddiy xabar — darhol; faqat oʻz ustuni oʻzgaradi', () => {
    const { onToggle } = view();
    fireEvent.click(sw('Test natijasi: Ota-ona'));
    expect(onToggle).toHaveBeenCalledExactlyOnceWith({
      audience: 'guardian',
      type: 'test_results_published',
      on: false,
    });
  });

  it('muhim xabar — bitta ogohlantirishdan keyin; yoqish — soʻramasdan', () => {
    const { onToggle } = view();
    fireEvent.click(sw('Toʻlov qabul qilindi: Ota-ona'));
    expect(onToggle).not.toHaveBeenCalled();
    const sheet = within(screen.getByRole('dialog', { name: n.offTitle }));
    fireEvent.click(sheet.getByRole('button', { name: n.off }));
    expect(onToggle).toHaveBeenCalledOnce();
    cleanup();
    const off = view({ ...DEFAULT_NOTICE_SETTINGS, guardian: { attendance_absent: false } });
    fireEvent.click(sw('Darsga kelmadi: Ota-ona'));
    expect(off.onToggle).toHaveBeenCalledWith({
      audience: 'guardian',
      type: 'attendance_absent',
      on: true,
    });
  });

  it('haftalik kun — bitta, tanlangani qayta yuborilmaydi', () => {
    const { onDay } = view();
    fireEvent.click(screen.getByRole('button', { name: 'Yakshanba' }));
    expect(onDay).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Shanba' }));
    expect(onDay).toHaveBeenCalledExactlyOnceWith(6);
  });

  it('oldindan koʻrsatish faqat bitta kalitni oʻzgartiradi', () => {
    const next = applyNotice(settings, { audience: 'student', type: 'announcement', on: false });
    expect(next.notices).toEqual({ ...settings.notices, student: { announcement: false } });
    expect(next.paymentCards).toBe(settings.paymentCards);
  });

  it('«Kim nima qildi»da tushunarli yozuv', () => {
    expect(fieldLabel('notice.guardian.attendance_late')).toBe('Kechikdi: ota-ona');
    expect(fieldLabel('notice.weeklyReportDay')).toBe(n.weekly);
    expect(fieldLabel('discountPercent')).toBe('Chegirma, %');
    expect(fieldLabel('reason')).toBe('Sababi');
    expect(fieldLabel('biror_yangi_maydon')).toBe(t.auditOtherField);
    expect([diffText(true), diffText(false)]).toEqual(['Ha', 'Yoʻq']);
  });
});

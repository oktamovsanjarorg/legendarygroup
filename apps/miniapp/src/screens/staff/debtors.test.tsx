import type { DebtorItem } from '@lg/contracts';
import { miniappMessages as t } from '@lg/i18n';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ALL_DEBTORS, type DebtorsData, debtorsPath } from '../../data/staff-debtors.js';
import { DebtorsView, type DebtorsViewProps } from './debtors.js';

afterEach(cleanup);
const c = t.debtors;
const item: DebtorItem = {
  id: 'd1',
  name: 'Aliyev Jasur',
  code: 'LG-10001',
  group: 'IELTS',
  debt: '1300000',
  overdueDays: 16,
  lastPayment: null,
  reminders: 0,
  critical: true,
  guardian: { name: 'Nodira', phone: '+998901234567' },
  canRemind: true,
  remindedToday: false,
  receiptPending: false,
  archived: false,
};

const data: DebtorsData = {
  items: [item],
  total: 1_300_000n,
  count: 1,
  unreachable: 0,
  buckets: { all: 8, d0_7: 0, d8_30: 6, d30: 2 },
};

function show(d: Partial<DebtorItem> = {}, over: Partial<DebtorsViewProps> = {}) {
  const fns = {
    onFilter: vi.fn(),
    onCard: vi.fn(),
    onPay: vi.fn(),
    onRemind: vi.fn(),
    onRemindAll: vi.fn(),
  };
  const items = [{ ...item, ...d }];
  render(
    <DebtorsView
      data={{ ...data, items, unreachable: items.filter((x) => !x.canRemind).length }}
      filter={ALL_DEBTORS}
      canPay
      remind={{ count: 5, already: 0 }}
      {...fns}
      {...over}
    />,
  );
  return fns;
}
const openRow = () => fireEvent.click(screen.getByRole('button', { name: /^AJ|^Aliyev Jasur/ }));

describe('MS-08 Qarzdorlar (T-132, T-561)', () => {
  it('qator: kechikish, summa, «Toʻladi»; bosilsa — qoʻngʻiroq va amallar', () => {
    const fns = show();
    expect(screen.getByText(/· 16 kun/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: `${c.pay}: Aliyev Jasur` }));
    expect(fns.onPay).toHaveBeenCalledWith(item);
    openRow();
    expect(screen.getByRole('link', { name: /Nodira/ }).getAttribute('href')).toBe(
      'tel:+998901234567',
    );
    fireEvent.click(screen.getByRole('button', { name: c.remind }));
    expect(fns.onRemind).toHaveBeenCalledWith(item);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('Q-100, T-530: botda yoʻq — alohida boʻlimda qoʻngʻiroq tugmasi; eslatma yoʻq, sababi bor', () => {
    show({ canRemind: false });
    expect(screen.getByText(c.notInBot.replace('{n}', '1'))).toBeTruthy();
    expect(screen.queryByText(/Botda bor/)).toBeNull();
    const call = screen.getByRole('link', { name: `${c.call}: Aliyev Jasur` });
    expect(call.getAttribute('href')).toBe('tel:+998901234567');
    openRow();
    expect(screen.queryByRole('button', { name: c.remind })).toBeNull();
    expect(screen.getByText(c.noTelegram)).toBeTruthy();
  });

  it('Q-100: bugun eslatilgan yoki arxivda — bittalab ham yuborib boʻlmaydi', () => {
    for (const d of [{ remindedToday: true }, { archived: true }]) {
      show(d);
      openRow();
      expect(screen.queryByRole('button', { name: c.remind })).toBeNull();
      cleanup();
    }
  });

  it('T-561: kompyuterda qator kartani yonida ochadi, eslatma — qoʻngʻiroqcha; karta ochiq — ismga joy', () => {
    const fns = show({}, { desk: { openId: undefined } });
    openRow();
    expect(fns.onCard).toHaveBeenCalledWith(item);
    expect(screen.queryByRole('dialog')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: `${c.remind}: Aliyev Jasur` }));
    expect(fns.onRemind).toHaveBeenCalledWith(item);
    cleanup();
    show({}, { desk: { openId: 'd1' } });
    expect(document.querySelector('[aria-current]')?.textContent).toContain('Aliyev Jasur');
    expect(screen.queryByRole('button', { name: `${c.remind}: Aliyev Jasur` })).toBeNull();
    cleanup();
    show({ remindedToday: true }, { desk: { openId: undefined } });
    expect(screen.queryByRole('button', { name: `${c.remind}: Aliyev Jasur` })).toBeNull();
  });

  it('toʻlov ruxsati yoʻq — «Toʻladi» ham, eslatma ham yoʻq (T-635)', () => {
    show({}, { canPay: false });
    expect(screen.queryByRole('button', { name: c.remindAll.replace('{n}', '5') })).toBeNull();
    openRow();
    expect(screen.queryByRole('button', { name: c.remind })).toBeNull();
    expect(screen.queryByRole('button', { name: new RegExp(`^${c.pay}`) })).toBeNull();
  });

  it('muddat tugmalari soni bilan, boʻshi yoʻq; boʻsh roʻyxatda ham filtr joyida', () => {
    const fns = show({}, { data: { ...data, items: [], count: 0, total: 0n } });
    expect(screen.getByText(c.empty)).toBeTruthy();
    expect(screen.getAllByRole('radio').map((x) => x.textContent)).toEqual([
      'Hammasi 8',
      '8–30 kun 6',
      '30+ kun 2',
    ]);
    fireEvent.click(screen.getByRole('radio', { name: /^30/ }));
    expect(fns.onFilter).toHaveBeenCalledWith({ bucket: 'd30', search: '' });
  });

  it('qidiruv — faqat uzun roʻyxatda; «N kishiga eslatish» hech kim boʻlmasa yoʻq', () => {
    const fns = show();
    expect(screen.queryByPlaceholderText(c.search)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: '5 kishiga eslatish' }));
    expect(fns.onRemindAll).toHaveBeenCalledOnce();
    cleanup();
    const many = { ...data, buckets: { ...data.buckets, all: 40 } };
    show({}, { data: many, remind: { count: 0, already: 3 } });
    expect(screen.getByPlaceholderText(c.search)).toBeTruthy();
    expect(screen.queryByRole('button', { name: /kishiga eslatish/ })).toBeNull();
    expect(screen.getByText(c.bulk.already.replace('{n}', '3'))).toBeTruthy();
  });

  it('soʻrov yoʻli: bir harf — qidiruvsiz; sahifa kursori', () => {
    expect(debtorsPath({ bucket: 'all', search: 'a' }, '')).toBe(
      '/billing/debtors?bucket=all&limit=100',
    );
    expect(debtorsPath({ bucket: 'd30', search: ' ali ' }, '100')).toBe(
      '/billing/debtors?bucket=d30&search=ali&limit=100&cursor=100',
    );
  });
});

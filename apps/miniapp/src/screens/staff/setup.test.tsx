import { formatPeriod, miniappMessages as t } from '@lg/i18n';
import { TelegramProvider } from '@lg/ui-tg';
import { createFakeWebApp } from '@lg/ui-tg/testing';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { type SetupRow, setupRequest } from '../../data/staff-setup.js';
import { SetupView } from './setup.js';

afterEach(cleanup);
const G = [{ enrollmentId: 'e1', groupId: 'g1', name: '1-guruh', price: 600000n }];

describe('MS-05b boshlangʻich holat (T-145, Q-94)', () => {
  it('kelgan oydan oʻtgan oygacha oylar; «Toʻlanmagan» — guruh narxi bilan; MainButton', () => {
    const wa = createFakeWebApp();
    const onRow = vi.fn();
    const onSave = vi.fn();
    render(
      <TelegramProvider webApp={wa}>
        <SetupView
          student="Karimov Aziz"
          today="2026-11-22"
          groups={G}
          rows={{ e1: { startDate: '2026-09-15', unpaid: {} } }}
          saving={false}
          onRow={onRow}
          onSave={onSave}
        />
      </TelegramProvider>,
    );
    expect(screen.getByRole('radiogroup', { name: formatPeriod('2026-09') })).toBeTruthy();
    expect(screen.getByRole('radiogroup', { name: formatPeriod('2026-10') })).toBeTruthy();
    expect(screen.queryByRole('radiogroup', { name: formatPeriod('2026-11') })).toBeNull();
    const oct = screen.getByRole('radiogroup', { name: formatPeriod('2026-10') });
    fireEvent.click(
      [...oct.querySelectorAll('[role=radio]')].find(
        (el) => el.textContent === t.staffSetup.unpaid,
      ) as HTMLElement,
    );
    expect(onRow).toHaveBeenCalledWith('e1', {
      startDate: '2026-09-15',
      unpaid: { '2026-10': 600000n },
    });
    expect(wa.MainButton.params).toMatchObject({ is_visible: true, text: t.staffSetup.save });
    wa.MainButton.click();
    expect(onSave).toHaveBeenCalledOnce();
  });

  it('har qatorda oy nomi koʻrinadi va qarz aynan oʻsha oyga yoziladi (T-527, 1-xato)', () => {
    let rows: Record<string, SetupRow> = { e1: { startDate: '2026-10-15', unpaid: {} } };
    const view = () => (
      <TelegramProvider webApp={createFakeWebApp()}>
        <SetupView
          student="Karimov Aziz"
          today="2026-12-25"
          groups={G}
          rows={rows}
          saving={false}
          onRow={(id, r) => (rows = { ...rows, [id]: r })}
          onSave={vi.fn()}
        />
      </TelegramProvider>
    );
    render(view());
    const items = screen.getAllByRole('radiogroup').map((g) => g.closest('li') as HTMLElement);
    expect(items.map((li) => li.firstElementChild?.textContent)).toEqual([
      formatPeriod('2026-10'),
      formatPeriod('2026-11'),
    ]);
    const nov = screen.getByText(formatPeriod('2026-11')).closest('li') as HTMLElement;
    fireEvent.click(within(nov).getByRole('radio', { name: t.staffSetup.unpaid }));
    expect(setupRequest(G, rows, '2026-12-25').openingDebts).toEqual([
      { enrollmentId: 'e1', period: '2026-11', amount: '600000' },
    ]);
  });

  it('shu oyda kelgan — oldingi oy yoʻq', () => {
    render(
      <TelegramProvider webApp={createFakeWebApp()}>
        <SetupView
          student="A"
          today="2026-11-22"
          groups={G}
          rows={{ e1: { startDate: '2026-11-05', unpaid: {} } }}
          saving={false}
          onRow={vi.fn()}
          onSave={vi.fn()}
        />
      </TelegramProvider>,
    );
    expect(screen.getByText(t.staffSetup.noMonths)).toBeTruthy();
  });
});

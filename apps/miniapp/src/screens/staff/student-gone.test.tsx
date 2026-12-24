import { formatMoney, miniappMessages as t } from '@lg/i18n';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { StudentCardView } from './student-card.js';

afterEach(cleanup);
const g = t.staffGone;
const NAME = 'Karimov Aziz';

function card(debt: bigint, over: { leaveFrom?: string | null; billingPending?: boolean } = {}) {
  const onLeave = vi.fn();
  const { leaveFrom = '2026-09-01', billingPending } = over;
  render(
    <StudentCardView
      s={{ id: 's1', code: 'LG-1', name: NAME, phone: '', groups: ['IELTS-1'], debt }}
      guardians={[]}
      billingPending={billingPending}
      manage={{
        m: {
          groups: [{ enrollmentId: 'e1', name: 'IELTS-1', text: '' }],
          past: [],
          canArchive: false,
          leaveFrom,
          archived: false,
        },
        busy: false,
        today: '2026-11-24',
        onLeave,
        onOpen: vi.fn(),
        onArchive: vi.fn(),
        onRestore: vi.fn(),
      }}
    />,
  );
  return onLeave;
}
const ask = () => {
  fireEvent.click(screen.getByText(g.open));
  return within(screen.getByRole('dialog', { name: g.title.replace('{name}', NAME) }));
};

describe('T-530 «Ketdi»: sana → tasdiq', () => {
  it('ikki bosish: bugungi sana tayyor; «Arxivlash» qatori oʻrnida', () => {
    const onLeave = card(0n);
    expect(screen.queryByText(t.studentCard.archive)).toBeNull();
    const dialog = ask();
    expect(dialog.queryByRole('alert')).toBeNull();
    expect(dialog.getByText(/IELTS-1/)).toBeTruthy();
    fireEvent.click(dialog.getByRole('button', { name: g.confirm }));
    expect(onLeave).toHaveBeenCalledExactlyOnceWith('2026-11-24');
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('qarzi bor — tasdiqdan oldin summasi; oldindan toʻlagani ham aytiladi', () => {
    card(650000n);
    expect(ask().getByRole('alert').textContent).toContain(formatMoney(650000n));
    cleanup();
    card(-200000n);
    expect(ask().getByRole('alert').textContent).toBe(
      g.advance.replace('{amount}', formatMoney(200000n)),
    );
    cleanup();
    card(0n, { billingPending: true });
    expect(ask().getByRole('alert').textContent).toBe(g.pending);
  });

  it('sana kelgan kundan oldin yoki kelajak — tasdiq tugmasi yoʻq, sababi yoziladi', () => {
    const onLeave = card(0n);
    const dialog = ask();
    const date = dialog.getByLabelText(t.staffLeave.date);
    for (const value of ['2026-08-31', '2026-11-25', '']) {
      fireEvent.change(date, { target: { value } });
      expect(dialog.queryByRole('button', { name: g.confirm })).toBeNull();
      expect(dialog.getByText(g.badDate.replace('{from}', '01.09.2026'))).toBeTruthy();
    }
    fireEvent.change(date, { target: { value: '2026-11-20' } });
    fireEvent.click(dialog.getByRole('button', { name: g.confirm }));
    expect(onLeave).toHaveBeenCalledExactlyOnceWith('2026-11-20');
  });

  it('rejali chiqish yoki boshlanmagan guruh — «Ketdi» yoʻq, eski yoʻl qoladi', () => {
    card(0n, { leaveFrom: null });
    expect(screen.queryByText(g.open)).toBeNull();
    expect(screen.getByText(t.studentCard.archiveBlocked)).toBeTruthy();
  });
});

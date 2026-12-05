import { miniappMessages as t } from '@lg/i18n';
import { TelegramProvider } from '@lg/ui-tg';
import { createFakeWebApp } from '@lg/ui-tg/testing';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { TestsView } from './tests.js';
import { UtestLinkView, parseUtestCode } from './utest-link.js';
import { UtestPanel } from './utest-panel.js';

afterEach(cleanup);

describe('T-198 utest kodi', () => {
  it.each([
    ['k7m2qx', 'K7M2QX'],
    [' AB 12 ', 'AB12'],
  ])('%s → %s', (raw, code) => expect(parseUtestCode(raw)).toBe(code));

  it.each(['', 'AB1', 'AB-12', 'ABCDEFGHIJKLM', 'АБВГ'])('rad: %s', (raw) =>
    expect(parseUtestCode(raw)).toBeNull(),
  );
});

describe('MT-07b UtestLinkView', () => {
  it('kod toʻgʻri boʻlmaguncha MainButton nofaol; bosilganda katta harfda uzatiladi', async () => {
    const wa = createFakeWebApp();
    const onSubmit = vi.fn();
    render(
      <TelegramProvider webApp={wa}>
        <UtestLinkView groupName="DTM-01" defaultDate="2026-12-05" onSubmit={onSubmit} />
      </TelegramProvider>,
    );
    await waitFor(() => expect(wa.MainButton.params.is_active).toBe(false));
    fireEvent.change(screen.getByLabelText(t.utest.code), { target: { value: 'k7m2qx' } });
    await waitFor(() => expect(wa.MainButton.params.is_active).toBe(true));
    act(() => wa.MainButton.click());
    expect(onSubmit).toHaveBeenCalledWith({ code: 'K7M2QX', date: '2026-12-05' });
  });

  it('xato matni koʻrinadi', () => {
    render(
      <TelegramProvider webApp={createFakeWebApp()}>
        <UtestLinkView
          groupName="DTM-01"
          defaultDate="2026-12-05"
          error="Topilmadi"
          onSubmit={vi.fn()}
        />
      </TelegramProvider>,
    );
    expect(screen.getByRole('alert').textContent).toBe('Topilmadi');
  });
});

describe('MT-08 UtestPanel', () => {
  const base = {
    code: 'K7M2QX',
    link: 'https://t.me/Utestappbot?startapp=K7M2QX',
    syncedAt: null,
    onRefresh: vi.fn(),
  };

  it('havola nusxalanadi; yangilash tugmasi faqat canRefresh da', async () => {
    const copy = vi.fn(async () => undefined);
    const { rerender } = render(<UtestPanel {...base} canRefresh copy={copy} />);
    fireEvent.click(screen.getByText(base.link));
    await waitFor(() => expect(copy).toHaveBeenCalledWith(base.link));
    fireEvent.click(screen.getByText(t.utest.refresh));
    expect(base.onRefresh).toHaveBeenCalled();
    rerender(<UtestPanel {...base} canRefresh={false} />);
    expect(screen.queryByText(t.utest.refresh)).toBeNull();
  });

  it('yangilash natijasi va topilmaganlar', () => {
    render(
      <UtestPanel
        {...base}
        canRefresh
        result={{
          imported: 2,
          updated: 1,
          unchanged: 0,
          unmatched: [{ name: 'Begona Bola' }],
          hidden: false,
          syncedAt: '2026-12-05T10:00:00.000Z',
        }}
      />,
    );
    expect(screen.getByRole('status').textContent).toContain('Yangi: 2');
    expect(screen.getByText('Begona Bola')).toBeTruthy();
    expect(screen.getByText(t.utest.unmatchedTitle.replace('{n}', '1'))).toBeTruthy();
  });

  it('natija hali yopiq — tushuntirish', () => {
    render(
      <UtestPanel
        {...base}
        canRefresh
        result={{
          imported: 0,
          updated: 0,
          unchanged: 0,
          unmatched: [],
          hidden: true,
          syncedAt: '',
        }}
      />,
    );
    expect(screen.getByRole('status').textContent).toBe(t.utest.hidden);
  });
});

describe('MT-07 utest belgisi va ulash tugmasi', () => {
  const tests = [
    {
      id: 'x',
      name: 'DTM',
      date: new Date('2026-12-05'),
      maxScore: 42,
      state: 'imported' as const,
      source: 'utest' as const,
    },
  ];

  it('asosiy ustozda tugma bor, yordamchida yoʻq; utest testida belgi', () => {
    const onLink = vi.fn();
    const { rerender } = render(
      <TelegramProvider webApp={createFakeWebApp()}>
        <TestsView
          groupName="G"
          tests={tests}
          canManage
          onCreate={vi.fn()}
          onOpen={vi.fn()}
          onLinkUtest={onLink}
        />
      </TelegramProvider>,
    );
    expect(screen.getByText(t.utest.badge)).toBeTruthy();
    fireEvent.click(screen.getByText(t.utest.linkAction));
    expect(onLink).toHaveBeenCalled();
    rerender(
      <TelegramProvider webApp={createFakeWebApp()}>
        <TestsView
          groupName="G"
          tests={tests}
          canManage={false}
          onCreate={vi.fn()}
          onOpen={vi.fn()}
          onLinkUtest={onLink}
        />
      </TelegramProvider>,
    );
    expect(screen.queryByText(t.utest.linkAction)).toBeNull();
  });
});

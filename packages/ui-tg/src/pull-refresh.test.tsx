import { miniappMessages as t } from '@lg/i18n';
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { canStartPull, PULL_MAX, PULL_THRESHOLD, pullDistance } from './pull-gesture.js';
import { PULL_DONE_MS, PULL_MAX_MS, PULL_MIN_MS, PullToRefresh } from './pull-refresh.js';
import { TelegramProvider } from './provider.js';
import { createFakeWebApp, type FakeWebApp } from './testing.js';

const badge = () => document.querySelector<HTMLElement>('[data-pull-spinner]')!;
const send = (type: string, y: number, x = 100) => {
  const e = new Event(type, { bubbles: true, cancelable: true });
  Object.defineProperty(e, 'touches', {
    value: type === 'touchend' ? [] : [{ clientX: x, clientY: y }],
  });
  document.querySelector('p')?.dispatchEvent(e);
  return e;
};
const pull = (dy: number, dx = 0) => {
  send('touchstart', 100);
  const move = send('touchmove', 100 + dy, 100 + dx);
  send('touchend', 0);
  return move;
};

function view(refresh: () => Promise<string | null>, wa: FakeWebApp = createFakeWebApp()) {
  wa.disableVerticalSwipes = () => undefined;
  render(
    <TelegramProvider webApp={wa}>
      <PullToRefresh onRefresh={refresh}>
        <p>roʻyxat</p>
      </PullToRefresh>
    </TelegramProvider>,
  );
  return wa;
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('PullToRefresh (T-590)', () => {
  it('chegaradan oʻtib qoʻyilsa yangilaydi va tebranadi, ✓ chiqadi; yarmida — yoʻq', async () => {
    const refresh = vi.fn(async () => null);
    const wa = view(refresh);
    pull(60);
    expect(refresh).not.toHaveBeenCalled();
    act(() => void pull(400));
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(wa.haptics).toEqual(['light']);
    expect(screen.getByRole('status').textContent).toBe(t.states.refreshing);
    // yangilanayotganda ikkinchi tortish hisobga olinmaydi
    pull(400);
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(badge().dataset['phase']).toBe('spin');
    await act(() => vi.advanceTimersByTimeAsync(PULL_MIN_MS));
    expect(badge().dataset['phase']).toBe('done');
    await act(() => vi.advanceTimersByTimeAsync(PULL_DONE_MS));
    expect(screen.queryByRole('status')).toBeNull();
    act(() => void pull(400));
    expect(refresh).toHaveBeenCalledTimes(2);
  });

  it('yangilanmasa ✓ chiqmaydi', async () => {
    view(async () => t.states.refreshOffline);
    act(() => void pull(400));
    await act(() => vi.advanceTimersByTimeAsync(PULL_MIN_MS));
    expect(badge().dataset['phase']).toBe('spin');
    expect(screen.getByRole('status').textContent).toBe(t.states.refreshOffline);
    expect(badge().style.opacity).toBe('0');
  });

  it('javob kelmasa 10 soniyada yopiladi va aytadi', async () => {
    view(() => new Promise(() => undefined));
    act(() => void pull(400));
    await act(() => vi.advanceTimersByTimeAsync(PULL_MAX_MS));
    expect(screen.getByRole('status').textContent).toBe(t.states.refreshSlow);
  });

  it('yonga va yuqoriga surish brauzerda qoladi', () => {
    const refresh = vi.fn(async () => null);
    view(refresh);
    expect(pull(100, 200).defaultPrevented).toBe(false);
    expect(pull(-100).defaultPrevented).toBe(false);
    expect(refresh).not.toHaveBeenCalled();
  });

  it('vertikal surishni oʻchirib boʻlmaydigan eski Telegramda ishlamaydi', () => {
    const refresh = vi.fn(async () => null);
    view(refresh, createFakeWebApp({ version: '7.0' }));
    expect(pull(400).defaultPrevented).toBe(false);
    expect(refresh).not.toHaveBeenCalled();
  });

  it('ochiq oyna, yozilgan matn yoki `data-no-pull` — boshlanmaydi', () => {
    const at = document.body.appendChild(document.createElement('div'));
    expect(canStartPull(at)).toBe(true);
    for (const html of [
      '<div aria-modal="true"></div>',
      '<span data-no-pull></span>',
      '<textarea>yozildi</textarea>',
      '<input value="5" />',
    ]) {
      at.innerHTML = html;
      expect(canStartPull(at)).toBe(false);
    }
    at.innerHTML = '<input type="search" value="ali" />';
    expect(canStartPull(at)).toBe(true);
    at.querySelector('input')?.focus();
    expect(canStartPull(at)).toBe(false);
    at.remove();
  });

  it('qarshilik: masofa barmoqdan sekin oʻsadi', () => {
    expect(pullDistance(3)).toBe(0);
    expect(pullDistance(100)).toBeLessThan(PULL_THRESHOLD);
    expect(pullDistance(1000)).toBeLessThanOrEqual(PULL_MAX);
  });
});

import { act, cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { type ReactNode, StrictMode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ActionBar, DeskActionBar, WithActionBar } from './action-bar.js';
import { type BottomButtonOptions, useBottomState } from './bottom-buttons.js';
import {
  PassiveControls,
  useClosingConfirmation,
  useMainButton,
  useSecondaryButton,
} from './controls.js';
import { TelegramProvider } from './provider.js';
import { LoadingState } from './states.js';
import { createFakeWebApp } from './testing.js';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function Main(p: BottomButtonOptions) {
  useMainButton(p);
  return null;
}
function Second(p: BottomButtonOptions) {
  useSecondaryButton(p);
  return null;
}
const show = (ui: ReactNode, version?: string) => {
  const wa = createFakeWebApp({ version });
  const wrap = (x: ReactNode) => (
    <StrictMode>
      <TelegramProvider webApp={wa}>{x}</TelegramProvider>
    </StrictMode>
  );
  const r = render(wrap(ui));
  return { wa, again: (x: ReactNode) => r.rerender(wrap(x)) };
};
const button = (name: string) => screen.getByRole('button', { name }) as HTMLButtonElement;

describe('ActionBar (T-565, 11-ux §4.1)', () => {
  it('«Asosiy» va sahifaning tugmasi; har biri oʻz ishini qiladi', async () => {
    const onHome = vi.fn();
    const onClick = vi.fn();
    show(
      <>
        <Main text="Yuborish" onClick={onClick} />
        <ActionBar onHome={onHome} />
      </>,
    );
    await userEvent.click(button('Yuborish'));
    expect(onClick).toHaveBeenCalledOnce();
    expect(onHome).not.toHaveBeenCalled();
    await userEvent.click(button('Asosiy'));
    expect(onHome).toHaveBeenCalledOnce();
  });

  it('yuklanmoqda va oʻchiq: bosilmaydi, takror soʻrov ketmaydi', async () => {
    const onClick = vi.fn();
    const ui = (p: Partial<BottomButtonOptions>) => (
      <>
        <Main text="Saqlash" onClick={onClick} {...p} />
        <ActionBar />
      </>
    );
    const { again } = show(ui({ loading: true }));
    expect(button('Saqlash').getAttribute('aria-busy')).toBe('true');
    await userEvent.click(button('Saqlash'));
    again(ui({ disabled: true }));
    expect(button('Saqlash').disabled).toBe(true);
    await userEvent.click(button('Saqlash'));
    expect(onClick).not.toHaveBeenCalled();
  });

  it('ikkinchi amal eski Telegramda ham koʻrinadi', () => {
    show(
      <>
        <Second text="Rad etish" onClick={vi.fn()} />
        <Main text="Tasdiqlash" onClick={vi.fn()} />
        <ActionBar onHome={vi.fn()} />
      </>,
      '6.0',
    );
    expect(screen.getAllByRole('button').map((b) => b.textContent)).toEqual([
      'Asosiy',
      'Rad etish',
      'Tasdiqlash',
    ]);
  });

  it('test ishlayotganda (`alone`) «Asosiy» yoʻq', () => {
    show(
      <>
        <Main text="Topshirish" onClick={vi.fn()} alone />
        <ActionBar onHome={vi.fn()} />
      </>,
    );
    expect(screen.queryByRole('button', { name: 'Asosiy' })).toBeNull();
  });

  it('bosilganda yozilayotgan maydon fokusdan chiqadi', async () => {
    const onClick = vi.fn(() => document.activeElement?.tagName);
    show(
      <>
        <input aria-label="Summa" />
        <Main text="Saqlash" onClick={onClick} />
        <ActionBar typing />
      </>,
    );
    await userEvent.click(screen.getByLabelText('Summa'));
    await userEvent.click(button('Saqlash'));
    expect(onClick).toHaveReturnedWith('BODY');
  });

  it('iPhone: klaviatura yopgan joycha yuqoriga koʻtariladi', () => {
    const listeners = new Set<() => void>();
    const view = {
      height: 700,
      offsetTop: 0,
      addEventListener: (_: string, cb: () => void) => listeners.add(cb),
      removeEventListener: (_: string, cb: () => void) => listeners.delete(cb),
    };
    vi.stubGlobal('visualViewport', view);
    vi.spyOn(document.documentElement, 'clientHeight', 'get').mockReturnValue(700);
    show(
      <>
        <Main text="Saqlash" onClick={vi.fn()} />
        <ActionBar typing />
      </>,
    );
    const bar = () => button('Saqlash').closest<HTMLElement>('[data-action-bar]')!;
    expect(bar().style.bottom).toBe('0px');
    view.height = 400;
    act(() => listeners.forEach((cb) => cb()));
    expect(bar().style.bottom).toBe('300px');
    vi.restoreAllMocks();
  });

  it('kompyuterda: tugma boʻlmasa qator ham yoʻq', () => {
    const { again } = show(<DeskActionBar />);
    expect(screen.queryAllByRole('button')).toHaveLength(0);
    again(
      <>
        <Main text="Saqlash" onClick={vi.fn()} />
        <DeskActionBar />
      </>,
    );
    expect(button('Saqlash')).toBeTruthy();
  });

  it('WithActionBar: tugma chiqib-yoʻqolsa ham sahifa holati saqlanadi', async () => {
    const page = (visible: boolean) => (
      <WithActionBar>
        <input aria-label="Ism" />
        <Main text="Davom etish" onClick={vi.fn()} visible={visible} />
      </WithActionBar>
    );
    const { again } = show(page(false));
    await userEvent.type(screen.getByLabelText('Ism'), 'Ali');
    again(page(true));
    expect(button('Davom etish')).toBeTruthy();
    expect((screen.getByLabelText('Ism') as HTMLInputElement).value).toBe('Ali');
  });
});

describe('useBottomState', () => {
  const seen = { current: null as ReturnType<typeof useBottomState> | null };
  function Probe() {
    seen.current = useBottomState();
    return null;
  }
  function Dirty() {
    useClosingConfirmation(true);
    return null;
  }

  it('maʼlumot kelmoqda va saqlanmagan bayroqlari; ekran ketsa — oʻchadi', () => {
    const { again } = show(
      <>
        <Probe />
        <LoadingState />
        <Dirty />
      </>,
    );
    expect(seen.current).toMatchObject({ main: null, busy: true, unsaved: true });
    again(<Probe />);
    expect(seen.current).toMatchObject({ main: null, busy: false, unsaved: false });
  });

  it('passiv (chap) roʻyxatning yuklanishi va tugmasi sanalmaydi', () => {
    show(
      <>
        <Probe />
        <PassiveControls>
          <LoadingState />
          <Main text="Roʻyxat" onClick={vi.fn()} />
        </PassiveControls>
      </>,
    );
    expect(seen.current).toMatchObject({ main: null, busy: false });
  });

  it('ikki boʻlakdan biri yashirin boʻlsa — koʻrinadigani chiqadi', () => {
    show(
      <>
        <Probe />
        <Main text="Excel" onClick={vi.fn()} />
        <Main text="Ball" onClick={vi.fn()} visible={false} />
      </>,
    );
    expect(seen.current?.main?.text).toBe('Excel');
  });
});

import type { TelegramThemeParams } from '@lg/ui-core';
import { bottomButtonsOf, type BottomSlot } from './bottom-buttons.js';
import type { Insets, SimpleButton, TelegramEvent, WebApp } from './telegram.js';

/**
 * Sahifaning pastki tugmasi testda: holati va bosish. Nomi eski (`wa.MainButton`), lekin bu endi
 * Telegram tugmasi emas — `useMainButton` koʻrsatayotgan ilova tugmasi (`ActionBar`).
 */
export interface FakeBottomButton {
  readonly params: { text?: string; is_active?: boolean; is_visible: boolean };
  readonly progress: boolean;
  click(): void;
}

export interface FakeSimpleButton extends SimpleButton {
  visible: boolean;
  click(): void;
}

function bottomButton(wa: () => WebApp, slot: BottomSlot): FakeBottomButton {
  const now = () => bottomButtonsOf(wa()).get()[slot];
  return {
    get params() {
      const b = now();
      return b
        ? { text: b.text, is_active: !b.disabled && !b.loading, is_visible: b.visible }
        : { is_visible: false };
    },
    get progress() {
      return now()?.loading ?? false;
    },
    click: () => now()?.press(),
  };
}

function simpleButton(): FakeSimpleButton {
  const handlers = new Set<() => void>();
  const b: FakeSimpleButton = {
    visible: false,
    show: () => ((b.visible = true), b),
    hide: () => ((b.visible = false), b),
    onClick: (cb) => (handlers.add(cb), b),
    offClick: (cb) => (handlers.delete(cb), b),
    click: () => handlers.forEach((h) => h()),
  };
  return b;
}

export interface FakeWebApp extends WebApp {
  MainButton: FakeBottomButton;
  SecondaryButton: FakeBottomButton;
  BackButton: FakeSimpleButton;
  SettingsButton: FakeSimpleButton;
  closingConfirmation: boolean;
  closed: boolean;
  /** `openLink` bilan ochilgan havolalar. */
  links: string[];
  /** `downloadFile` so'rovlari (T-213). */
  downloads: { url: string; file_name: string }[];
  /** `requestContact` chaqiruvlari soni va javobi (standart — rozi). */
  contactRequests: number;
  /** `requestFullscreen` chaqiruvlari soni. */
  fullscreenRequests: number;
  contactAnswer: boolean;
  /** Rozi bo'lganda qaytadigan imzoli javob. */
  contactResponse: string;
  haptics: string[];
  storage: Map<string, string>;
  colors: { header?: string; background?: string; bottomBar?: string };
  /** Hodisani qo'lda chiqarish (masalan, tema o'zgardi). */
  emit(event: TelegramEvent): void;
}

export interface FakeOptions {
  version?: string;
  /** Sukut — `tdesktop`. */
  platform?: string;
  initData?: string;
  startParam?: string;
  colorScheme?: 'light' | 'dark';
  themeParams?: TelegramThemeParams;
  safeAreaInset?: Insets;
  contentSafeAreaInset?: Insets;
}

const cmp = (a: string, b: string): number => {
  const [x, y] = [a.split('.').map(Number), b.split('.').map(Number)];
  for (let i = 0; i < Math.max(x.length, y.length); i++) {
    const d = (x[i] ?? 0) - (y[i] ?? 0);
    if (d !== 0) return d;
  }
  return 0;
};

/** To'liq ekran (8.0): so'rov darhol bajariladi va hodisa chiqadi. */
const fullscreen = (get: () => FakeWebApp) => {
  const set = (on: boolean) => {
    get().isFullscreen = on;
    get().emit('fullscreenChanged');
  };
  return {
    requestFullscreen: () => {
      get().fullscreenRequests += 1;
      set(true);
    },
    exitFullscreen: () => set(false),
  };
};

/** Testlar va Storybook uchun Telegram WebApp o'rnini bosuvchi (holatni yozib boradi). */
export function createFakeWebApp(o: FakeOptions = {}): FakeWebApp {
  const listeners = new Map<TelegramEvent, Set<() => void>>();
  const version = o.version ?? '8.0';
  const wa: FakeWebApp = {
    initData: o.initData ?? 'query_id=fake&user=%7B%22id%22%3A1%7D&hash=fake',
    initDataUnsafe: { start_param: o.startParam },
    version,
    platform: o.platform ?? 'tdesktop',
    colorScheme: o.colorScheme ?? 'light',
    themeParams: o.themeParams ?? {},
    safeAreaInset: o.safeAreaInset,
    contentSafeAreaInset: o.contentSafeAreaInset,
    isVersionAtLeast: (v) => cmp(version, v) >= 0,
    ready: () => undefined,
    expand: () => undefined,
    ...fullscreen(() => wa),
    close: () => void (wa.closed = true),
    openLink: (url) => void wa.links.push(url),
    openTelegramLink: (url) => void wa.links.push(url),
    downloadFile: (params, cb) => void (wa.downloads.push(params), cb?.(true)),
    requestContact: (cb) => {
      wa.contactRequests += 1;
      cb?.(wa.contactAnswer, wa.contactAnswer ? { response: wa.contactResponse } : undefined);
    },
    MainButton: bottomButton(() => wa, 'main'),
    SecondaryButton: bottomButton(() => wa, 'secondary'),
    BackButton: simpleButton(),
    SettingsButton: simpleButton(),
    HapticFeedback: {
      notificationOccurred: (t) => void wa.haptics.push(t),
      selectionChanged: () => void wa.haptics.push('selection'),
      impactOccurred: (style) => void wa.haptics.push(style),
    },
    CloudStorage: {
      getItem: (k, cb) => cb(null, wa.storage.get(k) ?? ''),
      setItem: (k, v, cb) => (wa.storage.set(k, v), cb?.(null, true)),
      removeItem: (k, cb) => (wa.storage.delete(k), cb?.(null, true)),
    },
    enableClosingConfirmation: () => void (wa.closingConfirmation = true),
    disableClosingConfirmation: () => void (wa.closingConfirmation = false),
    setHeaderColor: (c) => void (wa.colors.header = c),
    setBackgroundColor: (c) => void (wa.colors.background = c),
    setBottomBarColor: (c) => void (wa.colors.bottomBar = c),
    onEvent: (e, cb) => void listeners.set(e, (listeners.get(e) ?? new Set()).add(cb)),
    offEvent: (e, cb) => void listeners.get(e)?.delete(cb),
    emit: (e) => listeners.get(e)?.forEach((cb) => cb()),
    closingConfirmation: false,
    closed: false,
    links: [],
    downloads: [],
    contactRequests: 0,
    fullscreenRequests: 0,
    contactAnswer: true,
    contactResponse: 'contact=%7B%7D&auth_date=1&hash=fake',
    haptics: [],
    storage: new Map(),
    colors: {},
  };
  return wa;
}

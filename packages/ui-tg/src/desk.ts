import { useEffect, useState } from 'react';
import { supports, type WebApp } from './telegram.js';

/** Keng ekran chegarasi (Telegram Desktop, planshet) — T-164. CSS'dagi `desk:` varianti bilan bir xil. */
export const WIDE_QUERY = '(min-width: 900px)';

/** `true` — keng oyna: pastki menyu o'rniga yon panel. */
export function useWide(query = WIDE_QUERY): boolean {
  const get = () => typeof window !== 'undefined' && !!window.matchMedia?.(query).matches;
  const [wide, setWide] = useState(get);
  useEffect(() => {
    const mq = window.matchMedia?.(query);
    if (!mq) return;
    const on = () => setWide(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, [query]);
  return wide;
}

/** Kompyuter mijozlari: Telegram Desktop, macOS va brauzerdagi Telegram (web.telegram.org). */
const DESKTOP = new Set(['tdesktop', 'macos', 'weba', 'webk', 'web']);

export const isDesktopClient = (wa: WebApp) => DESKTOP.has(wa.platform);

/** To'liq ekranni foydalanuvchi bosganda so'rash mumkinmi (tor oynadagi «Kengaytirish» tugmasi). */
export const canGoFullscreen = (wa: WebApp) =>
  isDesktopClient(wa) && supports(wa, 'fullscreen') && !wa.isFullscreen;

const WINDOW_MODE = 'lg.desk.window';

/** Shu kompyuterda foydalanuvchi kichik oynani tanlaganmi (saqlab bo'lmasa — yo'q). */
function prefersWindow(): boolean {
  try {
    return localStorage.getItem(WINDOW_MODE) === '1';
  } catch {
    return false;
  }
}

function rememberWindow(small: boolean) {
  try {
    if (small) localStorage.setItem(WINDOW_MODE, '1');
    else localStorage.removeItem(WINDOW_MODE);
  } catch {
    // Saqlash taqiqlangan — tanlov faqat shu ochilishda amal qiladi.
  }
}

/**
 * Xodim kompyuterda (Telegram Desktop/macOS) — to'liq ekran (T-164, Q-115): sukut bo'yicha Mini App
 * tor oynada ochiladi va yon panel/yonma-yon ko'rinish ko'rinmaydi. Foydalanuvchi bir marta
 * kichraytirgan bo'lsa (bizning tugma yoki Telegram'niki) — keyingi ochilishlarda so'ralmaydi (T-245).
 */
export function useDesktopFullscreen(wa: WebApp, on: boolean) {
  useEffect(() => {
    if (!on || !isDesktopClient(wa) || !supports(wa, 'fullscreen')) return;
    if (!prefersWindow() && !wa.isFullscreen) wa.requestFullscreen?.();
    const remember = () => rememberWindow(!wa.isFullscreen);
    wa.onEvent('fullscreenChanged', remember);
    return () => wa.offEvent('fullscreenChanged', remember);
  }, [wa, on]);
}

/** To'liq ekran holati va almashtirish; `null` — bu mijozda boshqarib bo'lmaydi. */
export function useFullscreenToggle(wa: WebApp): { full: boolean; toggle: () => void } | null {
  const [full, setFull] = useState(!!wa.isFullscreen);
  useEffect(() => {
    const sync = () => setFull(!!wa.isFullscreen);
    sync();
    wa.onEvent('fullscreenChanged', sync);
    return () => wa.offEvent('fullscreenChanged', sync);
  }, [wa]);
  if (!isDesktopClient(wa) || !supports(wa, 'fullscreen')) return null;
  return { full, toggle: () => (full ? wa.exitFullscreen?.() : wa.requestFullscreen?.()) };
}

/** Klaviatura yorlig'i: macOS'da ⌘, boshqalarda Ctrl. */
export const modKey = (platform: string) => (platform === 'macos' ? '⌘' : 'Ctrl');

/** Ctrl/⌘ + `key` — global yorliq (masalan, buyruqlar oynasi). Matn maydonida ham ishlaydi. */
export function useHotkey(key: string, run: () => void, on = true) {
  useEffect(() => {
    if (!on) return;
    const handler = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === key) {
        e.preventDefault();
        run();
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [key, run, on]);
}

const TYPING =
  'input:not([type=checkbox]):not([type=radio]):not([type=button]), textarea, select, [contenteditable=true]';

/** Fokusda telefon klaviaturasi ochiladigan maydonmi. */
export const isTypingField = (el: Element | null): boolean => !!el?.matches(TYPING);

/** Klaviatura yopilgach menyu shuncha kutib qaytadi: bosish (mousedown → click) tugab ulgursin. */
const RETURN_MS = 150;

/**
 * Telefon klaviaturasi ochiqmi (matn maydonida fokus). Ochiq bo'lsa pastki menyu yashiriladi —
 * aks holda u klaviatura ustiga sakrab chiqib, yozish joyini yopadi (T-175). «Yozyapti» tugashi
 * bosish tugagandan keyin aytiladi: aks holda menyu barmoq ostida paydo bo'lib, qidiruvdan keyin
 * pastdagi qatorni bosish yo'qolardi (T-545).
 */
export function useTyping(): boolean {
  const [typing, setTyping] = useState(false);
  useEffect(() => {
    let pressed = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const inField = () => isTypingField(document.activeElement);
    const later = () => {
      clearTimeout(timer);
      timer = setTimeout(() => !pressed && setTyping(inField()), RETURN_MS);
    };
    const onFocus = () => (inField() ? setTyping(true) : later());
    const onDown = () => (pressed = true);
    const onUp = () => {
      pressed = false;
      later();
    };
    const events = [
      ['focusin', onFocus],
      ['focusout', later],
      ['pointerdown', onDown],
      ['pointerup', onUp],
      ['pointercancel', onUp],
    ] as const;
    for (const [name, on] of events) document.addEventListener(name, on, true);
    return () => {
      clearTimeout(timer);
      for (const [name, on] of events) document.removeEventListener(name, on, true);
    };
  }, []);
  return typing;
}

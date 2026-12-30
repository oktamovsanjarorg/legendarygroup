import { useContext, useEffect, useRef } from 'react';
import { type BottomButtonOptions, useBottomButton, useBottomFlag } from './bottom-buttons.js';
import { PassiveContext } from './passive.js';
import { useWebApp } from './provider.js';
import { type SimpleButton, supports, type WebApp } from './telegram.js';

export { PassiveControls } from './passive.js';
export type { BottomButtonOptions } from './bottom-buttons.js';

/** Eng so'nggi callback'ga havola: obuna har renderda qayta qilinmaydi. */
function useLatest<T>(value: T) {
  const ref = useRef(value);
  ref.current = value;
  return ref;
}

/**
 * Ekranning asosiy amali (11-ux §4.1): ilovaning oʻz tugmasi, pastda «Asosiy» yonida (`ActionBar`).
 * Telegramning MainButton'i ishlatilmaydi: rangi boshqa edi va undan chiqish yoʻli koʻrinmasdi.
 */
export const useMainButton = (opts: BottomButtonOptions): void => useBottomButton('main', opts);

/** Ikkinchi amal — asosiysining chap yonida. */
export const useSecondaryButton = (opts: BottomButtonOptions): void =>
  useBottomButton('secondary', opts);

function useSimpleButton(button: SimpleButton | null, onClick: (() => void) | null) {
  const latest = useLatest(onClick);
  const active = onClick !== null;
  useEffect(() => {
    if (!button || !active) return;
    const handler = () => latest.current?.();
    button.onClick(handler).show();
    return () => {
      button.offClick(handler).hide();
    };
  }, [button, active, latest]);
}

/** Orqaga — faqat Telegram `BackButton` (ichki "Orqaga" chizilmaydi). `null` — yashirin. */
export function useBackButton(onBack: (() => void) | null): void {
  const wa = useWebApp();
  const passive = useContext(PassiveContext);
  useSimpleButton(!passive && supports(wa, 'backButton') ? wa.BackButton : null, onBack);
}

/** Telegram menyusidagi "Sozlamalar" bandi (Bot API 7.0+). */
export function useSettingsButton(onOpen: (() => void) | null): void {
  const wa = useWebApp();
  useSimpleButton(supports(wa, 'settingsButton') ? wa.SettingsButton : null, onOpen);
}

/** Saqlanmagan o'zgarish bo'lsa yopishdan va «Asosiy»/menyuga o'tishdan oldin so'raladi (11-ux §4.3). */
export function useClosingConfirmation(enabled: boolean): void {
  const wa = useWebApp();
  const passive = useContext(PassiveContext);
  useBottomFlag('unsaved', enabled);
  useEffect(() => {
    if (passive || !enabled || !supports(wa, 'closingConfirmation')) return;
    wa.enableClosingConfirmation();
    return () => wa.disableClosingConfirmation();
  }, [wa, enabled, passive]);
}

export interface Haptic {
  success(): void;
  error(): void;
  warning(): void;
  selection(): void;
}

/** Haptic (11-ux §4.2): muvaffaqiyat/xato/holat almashtirish. Qo'llanmasa — jim. */
export function haptic(wa: WebApp): Haptic {
  const on = supports(wa, 'haptic');
  const h = wa.HapticFeedback;
  return {
    success: () => on && h.notificationOccurred('success'),
    error: () => on && h.notificationOccurred('error'),
    warning: () => on && h.notificationOccurred('warning'),
    selection: () => on && h.selectionChanged(),
  };
}

export const useHaptic = (): Haptic => haptic(useWebApp());

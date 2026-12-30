import { useContext, useLayoutEffect, useRef, useSyncExternalStore } from 'react';
import { PassiveContext } from './passive.js';
import { useOptionalWebApp, useWebApp } from './provider.js';
import type { WebApp } from './telegram.js';

export interface BottomButtonOptions {
  text: string;
  onClick: () => void;
  /** Bosib bo'lmaydi (masalan, forma to'liq emas). */
  disabled?: boolean;
  /** So'rov ketmoqda: aylana + takroriy bosishdan himoya. */
  loading?: boolean;
  /** `false` — yashirin (hook chaqirilaveradi, React qoidasi). */
  visible?: boolean;
  /** Yonida «Asosiy» chiqmaydi: test ishlayotgan oʻquvchi bilmasdan chiqib ketmasin. */
  alone?: boolean;
  /** Qaytarib boʻlmas amal («Bekor qilish», «Ketdi»): tugma qizil. */
  danger?: boolean;
}

export type BottomSlot = 'main' | 'secondary';

/** Sahifa hozir koʻrsatayotgan tugma. */
export interface BottomButtonState {
  text: string;
  disabled: boolean;
  loading: boolean;
  visible: boolean;
  alone: boolean;
  danger: boolean;
  /** Oʻchiq yoki yuklanayotgan boʻlsa — hech narsa qilmaydi. */
  press: () => void;
}

export interface BottomState {
  main: BottomButtonState | null;
  secondary: BottomButtonState | null;
  /** Sahifa maʼlumoti kelmoqda: tugmasi bor-yoʻqligi hali nomaʼlum. */
  busy: boolean;
  /** Sahifa «saqlanmagan maʼlumot bor» dedi (`useClosingConfirmation`). */
  unsaved: boolean;
}

type Flag = 'busy' | 'unsaved';
const EMPTY: BottomState = { main: null, secondary: null, busy: false, unsaved: false };

/** Bir nechta sahifa boʻlagi tugma soʻrasa — oxirgi koʻrinadigani; koʻrinadigani yoʻq — oxirgisi. */
const topOf = (all: ReadonlyMap<object, BottomButtonState>): BottomButtonState | null => {
  const list = [...all.values()];
  return list.filter((b) => b.visible).at(-1) ?? list.at(-1) ?? null;
};

export class BottomButtons {
  private readonly buttons = {
    main: new Map<object, BottomButtonState>(),
    secondary: new Map<object, BottomButtonState>(),
  };
  private readonly flags = { busy: new Set<object>(), unsaved: new Set<object>() };
  private readonly listeners = new Set<() => void>();
  private state = EMPTY;

  readonly get = (): BottomState => this.state;
  readonly subscribe = (cb: () => void) => {
    this.listeners.add(cb);
    return () => void this.listeners.delete(cb);
  };

  put(slot: BottomSlot, owner: object, button: BottomButtonState | null) {
    if (button) this.buttons[slot].set(owner, button);
    else this.buttons[slot].delete(owner);
    this.emit();
  }

  flag(name: Flag, owner: object, on: boolean) {
    if (on) this.flags[name].add(owner);
    else this.flags[name].delete(owner);
    this.emit();
  }

  private emit() {
    this.state = {
      main: topOf(this.buttons.main),
      secondary: topOf(this.buttons.secondary),
      busy: this.flags.busy.size > 0,
      unsaved: this.flags.unsaved.size > 0,
    };
    for (const cb of this.listeners) cb();
  }
}

const stores = new WeakMap<WebApp, BottomButtons>();

/** Ilovaning pastki tugmalari — har `WebApp` uchun bitta. */
export function bottomButtonsOf(wa: WebApp): BottomButtons {
  const found = stores.get(wa) ?? new BottomButtons();
  stores.set(wa, found);
  return found;
}

/** Pastki qism uchun joriy holat (layout va `ActionBar`). */
export function useBottomState(): BottomState {
  const store = bottomButtonsOf(useWebApp());
  return useSyncExternalStore(store.subscribe, store.get, store.get);
}

/**
 * Sahifaning tugmasi: layout effect'da yoziladi — sahifa almashganda bir kadr ham eski tugma yoki
 * boʻsh joy koʻrinmaydi. Passiv hududdagi (chap roʻyxat) ekran tugma koʻrsatmaydi.
 */
export function useBottomButton(slot: BottomSlot, opts: BottomButtonOptions): void {
  const { text, disabled = false, loading = false, visible = true } = opts;
  const { alone = false, danger = false } = opts;
  const store = bottomButtonsOf(useWebApp());
  const passive = useContext(PassiveContext);
  const owner = useRef({}).current;
  const latest = useRef(opts.onClick);
  latest.current = opts.onClick;
  useLayoutEffect(() => {
    if (passive) return;
    const press = () => {
      if (!loading && !disabled) latest.current();
    };
    store.put(slot, owner, { text, disabled, loading, visible, alone, danger, press });
  }, [store, slot, owner, passive, text, disabled, loading, visible, alone, danger]);
  useLayoutEffect(() => {
    if (passive) return;
    return () => store.put(slot, owner, null);
  }, [store, slot, owner, passive]);
}

/** Bayroq: `on` boʻlib turgan paytda yoqiq. Telegramsiz (Storybook, alohida test) — jim. */
export function useBottomFlag(name: Flag, on: boolean): void {
  const wa = useOptionalWebApp();
  const passive = useContext(PassiveContext);
  const owner = useRef({}).current;
  const store = wa && !passive && on ? bottomButtonsOf(wa) : null;
  useLayoutEffect(() => {
    if (!store) return;
    store.flag(name, owner, true);
    return () => store.flag(name, owner, false);
  }, [store, name, owner]);
}

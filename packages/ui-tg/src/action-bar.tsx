import { miniappMessages as t } from '@lg/i18n';
import { House, LoaderCircle } from 'lucide-react';
import type { ReactNode } from 'react';
import { type BottomButtonState, useBottomState } from './bottom-buttons.js';
import { isTypingField, useTyping } from './desk.js';
import { useKeyboardInset } from './keyboard-inset.js';
import { TAB_BAR_SPACE } from './tab-bar.js';

/** Klaviatura ochiq paytda qator ixcham: telefonning pastki chizigʻi klaviatura ostida. */
export const ACTION_BAR_TYPING_SPACE = '72px';

const base =
  'flex h-14 desk:h-auto desk:min-h-11 desk:py-1.5 desk:rounded-[14px] min-w-0 items-center justify-center rounded-[15px] font-semibold outline-offset-2 focus-visible:outline-2 focus-visible:outline-primary';
const label =
  'desk:text-[15px] desk:px-5 text-[clamp(14px,4.2vw,16.5px)] leading-[1.15] text-balance';

/** Avval klaviatura yopiladi, keyin sahifaning amali bajariladi (oyna klaviatura ostida qolmasin). */
function press(button: BottomButtonState) {
  const field = document.activeElement;
  if (field instanceof HTMLElement && isTypingField(field)) field.blur();
  button.press();
}

function Action({ button, main }: { button: BottomButtonState; main: boolean }) {
  const color = main
    ? button.danger
      ? 'bg-danger text-white enabled:hover:brightness-95 enabled:active:brightness-90'
      : 'bg-primary text-primary-text enabled:hover:brightness-95 enabled:active:brightness-90'
    : 'border border-border bg-bg text-text enabled:hover:bg-surface enabled:active:bg-surface';
  return (
    <button
      type="button"
      data-bottom-button={main ? 'main' : 'secondary'}
      disabled={button.disabled || button.loading}
      aria-busy={button.loading || undefined}
      // Bosilayotganda fokus joyida qoladi: klaviatura yopilib, tugma barmoq ostidan siljimaydi.
      onPointerDown={(e) => e.preventDefault()}
      onMouseDown={(e) => e.preventDefault()}
      onClick={() => press(button)}
      className={`${base} ${label} ${color} flex-1 gap-2 px-2 ${button.loading ? '' : 'disabled:opacity-50'}`}
    >
      {button.loading && <LoaderCircle className="size-5 shrink-0 animate-spin" aria-hidden />}
      <span className="min-w-0 break-words">{button.text}</span>
    </button>
  );
}

function HomeButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`${base} w-[20%] min-w-14 shrink-0 flex-col gap-0.5 bg-primary/12 text-[12.5px] leading-tight text-[color-mix(in_oklab,var(--lg-primary)_82%,black)] hover:bg-primary/18 active:bg-primary/18`}
    >
      <House className="size-6" strokeWidth={1.9} aria-hidden />
      {t.bottomNav.home}
    </button>
  );
}

/** Sahifa bergan tugmalar; `null` — hali yoʻq yoki yashirin. */
function useActions(): { alone: boolean; buttons: ReactNode } {
  const { main, secondary } = useBottomState();
  if (!main?.visible && !secondary?.visible) return { alone: false, buttons: null };
  return {
    alone: main?.alone ?? false,
    buttons: (
      <>
        {secondary?.visible && <Action button={secondary} main={false} />}
        {main?.visible && <Action button={main} main />}
      </>
    ),
  };
}

/**
 * Kompyuter: mazmun ortidan, chapda, oʻz enida (uzun sahifada pastda koʻrinib turadi). Tugma yoʻq —
 * qator ham yoʻq.
 */
export function DeskActionBar() {
  const { buttons } = useActions();
  if (!buttons) return null;
  return (
    <div className="sticky bottom-0 z-10 bg-surface px-[30px] py-3">
      <div className="flex w-fit max-w-full flex-wrap gap-2 [&>button]:min-w-44">{buttons}</div>
    </div>
  );
}

interface Props {
  /** «Asosiy» bosildi; yoʻq boʻlsa — tugma butun kenglikda (kirish ekranlari, klaviatura ochiq). */
  onHome?: () => void;
  typing?: boolean;
}

/**
 * Ichki sahifaning pastki qatori (T-565): chapda «Asosiy» (20%), oʻngda sahifaning tugmasi yoki
 * ikkitasi. Tugmalarni sahifa `useMainButton` / `useSecondaryButton` bilan beradi. Tugma hali
 * maʼlum boʻlmasa (maʼlumot kelmoqda) — oʻrni boʻsh koʻrinib turadi. Orqasi sahifa fonida: mazmun
 * tugma ostidan koʻrinib turmaydi.
 */
export function ActionBar({ onHome, typing = false }: Props) {
  const { alone, buttons } = useActions();
  const bottom = useKeyboardInset(typing);
  return (
    <div
      data-action-bar
      className="fixed inset-x-0 z-10 bg-surface pt-2"
      style={{
        bottom,
        paddingBottom: typing ? 8 : 'calc(var(--lg-safe-bottom, 0px) + 14px)',
        paddingLeft: 'calc(var(--lg-safe-left, 0px) + 14px)',
        paddingRight: 'calc(var(--lg-safe-right, 0px) + 14px)',
      }}
    >
      <div className="mx-auto flex w-full max-w-lg gap-2">
        {onHome && !alone && <HomeButton onClick={onHome} />}
        {buttons ?? <span aria-hidden className={`${base} flex-1 bg-primary/12`} />}
      </div>
    </div>
  );
}

/** Menyusiz ekranlar (kirish, tanishtiruv): pastda faqat sahifaning tugmasi, ostida joy qoladi. */
export function WithActionBar({ children }: { children: ReactNode }) {
  const shown = useActions().buttons !== null;
  const typing = useTyping();
  const space = typing ? ACTION_BAR_TYPING_SPACE : TAB_BAR_SPACE;
  return (
    <>
      <div style={shown ? { paddingBottom: space } : undefined}>{children}</div>
      {shown && <ActionBar typing={typing} />}
    </>
  );
}

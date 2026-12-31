import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useDialogFocus, useTopEscape } from './dialog-keys.js';
import { useSheetBack } from './sheet-back.js';

export interface SheetAction {
  label: string;
  icon?: ReactNode;
  tone?: 'default' | 'danger';
  onSelect: () => void;
}

interface Props {
  open: boolean;
  title?: string;
  actions: readonly SheetAction[];
  cancelLabel: string;
  onClose: () => void;
  children?: ReactNode;
}

/**
 * Pastdan chiquvchi menyu (uzoq bosish amallari, 11-ux §4.5 tasdiqlash oynasi asosi).
 * Klaviatura ochilib joy qolmasa — ichi suriladi, «Yopish» doim koʻrinadi (T-530).
 * Kompyuterda — oʻrtada. Amal nomi tugmada ("Rad etish", "OK" emas). Fon yoki Esc — yopiladi.
 * Sahifadan tashqarida (`body`) chiziladi: yopishqoq panel yoki ustun ichidan ochilsa ham hamma narsaning ustida.
 */
export function ActionSheet({ open, ...p }: Props) {
  return open ? createPortal(<Sheet {...p} />, document.body) : null;
}

function Sheet({ title, actions, cancelLabel, onClose, children }: Omit<Props, 'open'>) {
  const ref = useDialogFocus();
  useTopEscape(true, onClose);
  useSheetBack(onClose);
  return (
    <div
      className="fixed inset-0 z-40 flex flex-col justify-end bg-black/40 desk:items-center desk:justify-center"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="flex max-h-full flex-col gap-2 p-3 outline-none desk:w-full desk:max-w-md"
        style={{
          paddingTop: 'calc(var(--lg-safe-top, 0px) + 12px)',
          paddingBottom: 'calc(var(--lg-safe-bottom, 0px) + 12px)',
        }}
        onClick={(e) => e.stopPropagation()}
        ref={ref}
        tabIndex={-1}
      >
        <div className="min-h-0 overflow-y-auto overscroll-contain rounded-xl bg-bg">
          {title && <p className="px-4 py-3 text-center text-sm text-text-muted">{title}</p>}
          {children}
          {actions.map((a) => (
            <button
              key={a.label}
              type="button"
              onClick={a.onSelect}
              className={`flex min-h-12 w-full items-center justify-center gap-2 border-t border-border text-base hover:bg-surface active:bg-surface ${a.tone === 'danger' ? 'text-danger' : 'text-link'}`}
            >
              {a.icon}
              {a.label}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={onClose}
          className="min-h-12 shrink-0 rounded-xl bg-bg text-base font-semibold text-link hover:bg-surface active:bg-surface"
        >
          {cancelLabel}
        </button>
      </div>
    </div>
  );
}

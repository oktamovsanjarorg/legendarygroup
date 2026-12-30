import { type ReactNode, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useDialogFocus } from './dialog-keys.js';

interface Props {
  /** Ekran oʻquvchisi uchun oyna nomi. */
  label: string;
  onClose: () => void;
  /** Ichida oq kartalar boʻlsa — ekrandagidek kulrang fon. */
  cards?: boolean;
  /** Kompyuterda kengroq: ichi yonma-yon joylashadi. Telefonda farqi yoʻq. */
  wide?: boolean;
  children: ReactNode;
}

/**
 * Pastdan chiqadigan oyna: roʻyxat ustida bitta ish (izoh yozish). Fon yoki Esc — yopiladi.
 * Klaviatura ochilib joy qolmasa, ichi suriladi; kompyuterda — oʻrtada.
 * `body`da chiziladi: yopishqoq panel yoki ustun ichidan ochilsa ham hamma narsaning ustida.
 */
export function BottomSheet(p: Props) {
  return createPortal(<Sheet {...p} />, document.body);
}

function Sheet({ label, onClose, cards = false, wide = false, children }: Props) {
  const ref = useDialogFocus();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div
      className="fixed inset-0 z-40 flex flex-col justify-end bg-black/45 desk:items-center desk:justify-center desk:pb-3"
      style={{ paddingTop: 'calc(var(--lg-safe-top, 0px) + 12px)' }}
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={label}
        className={`mx-auto flex min-h-0 w-full max-w-lg flex-col gap-3 overflow-y-auto overscroll-contain rounded-t-3xl outline-none px-4 pt-2 desk:mx-0 desk:rounded-3xl desk:pt-4 ${wide ? 'desk:max-w-2xl' : ''} ${cards ? 'bg-surface' : 'bg-bg'}`}
        style={{ paddingBottom: 'calc(var(--lg-safe-bottom, 0px) + 16px)' }}
        onClick={(e) => e.stopPropagation()}
        ref={ref}
        tabIndex={-1}
      >
        <span
          aria-hidden
          className="h-1 w-10 shrink-0 self-center rounded-full bg-border desk:hidden"
        />
        {children}
      </div>
    </div>
  );
}

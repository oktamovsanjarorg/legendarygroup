import { type ReactNode, useEffect } from 'react';
import { createPortal } from 'react-dom';

interface Props {
  /** Ekran oʻquvchisi uchun oyna nomi. */
  label: string;
  onClose: () => void;
  /** Ichida oq kartalar boʻlsa — kulrang fon (sahifadagidek). */
  cards?: boolean;
  children: ReactNode;
}

/**
 * Pastdan chiqadigan oyna: roʻyxat ustida bitta ish (izoh yozish). Fon yoki Esc — yopiladi.
 * Klaviatura ochilib joy qolmasa, ichi suriladi; kompyuterda — oʻrtada.
 * `body`da chiziladi: yonma-yon koʻrinishda oʻng paneldagi belgilar ustiga chiqib qolmaydi (T-566).
 */
export function BottomSheet({ label, onClose, cards = false, children }: Props) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return createPortal(
    <div
      className="fixed inset-0 z-40 flex flex-col justify-end bg-black/45 desk:items-center desk:justify-center"
      style={{ paddingTop: 'calc(var(--lg-safe-top, 0px) + 12px)' }}
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={label}
        className={`mx-auto flex min-h-0 w-full max-w-lg flex-col gap-3 overflow-y-auto overscroll-contain rounded-t-3xl px-4 pt-2 desk:mx-0 desk:rounded-3xl ${cards ? 'bg-surface' : 'bg-bg'}`}
        style={{ paddingBottom: 'calc(var(--lg-safe-bottom, 0px) + 16px)' }}
        onClick={(e) => e.stopPropagation()}
      >
        <span aria-hidden className="h-1 w-10 shrink-0 self-center rounded-full bg-border" />
        {children}
      </div>
    </div>,
    document.body,
  );
}

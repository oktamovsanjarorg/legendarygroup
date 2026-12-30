import { type ReactNode, useEffect } from 'react';
import { createPortal } from 'react-dom';

interface Props {
  /** Ekran oʻquvchisi uchun oyna nomi. */
  label: string;
  onClose: () => void;
  /** Tepada, chetdan ajralgan karta (kalendar): ochgan qatori yonida. Standart — pastdan. */
  top?: boolean;
  /** Ichida oq kartalar boʻlsa — kulrang fon (sahifadagidek). */
  cards?: boolean;
  children: ReactNode;
}

/**
 * Pastdan chiqadigan oyna: roʻyxat ustida bitta ish (izoh yozish). Fon yoki Esc — yopiladi.
 * Klaviatura ochilib joy qolmasa, ichi suriladi; kompyuterda — oʻrtada.
 * `body`da chiziladi: yonma-yon koʻrinishda oʻng paneldagi belgilar ustiga chiqib qolmaydi (T-566).
 */
export function BottomSheet({ label, onClose, top = false, cards = false, children }: Props) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return createPortal(
    <div
      className={`fixed inset-0 z-40 flex flex-col bg-black/45 ${top ? 'px-3.5' : 'justify-end'} desk:items-center desk:justify-center desk:pt-3!`}
      style={{ paddingTop: `calc(var(--lg-safe-top, 0px) + ${top ? 'min(84px, 12vh)' : '12px'})` }}
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={label}
        className={`mx-auto flex min-h-0 w-full flex-col gap-3 overflow-y-auto overscroll-contain desk:mx-0 ${cards ? 'bg-surface' : 'bg-bg'} ${top ? 'max-w-sm rounded-[22px] p-3.5' : 'max-w-lg rounded-t-3xl px-4 pt-2 desk:rounded-3xl'}`}
        style={top ? undefined : { paddingBottom: 'calc(var(--lg-safe-bottom, 0px) + 16px)' }}
        onClick={(e) => e.stopPropagation()}
      >
        {!top && (
          <span aria-hidden className="h-1 w-10 shrink-0 self-center rounded-full bg-border" />
        )}
        {children}
      </div>
    </div>,
    document.body,
  );
}

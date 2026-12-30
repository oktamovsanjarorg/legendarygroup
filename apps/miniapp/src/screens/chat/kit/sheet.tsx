import { type ReactNode, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useSheetBack } from '../../../sheet-back.js';
import { Icon } from './icon.js';
import { useDialogFocus } from './keys.js';

/** iOS'da klaviatura sahifani qisqartirmaydi: oyna uning ustiga koʻtariladi. */
function useAboveKeyboard() {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const sync = () => {
      const hidden = Math.max(0, window.innerHeight - vv.height - vv.offsetTop);
      box.current?.style.setProperty('--kb', `${hidden}px`);
    };
    sync();
    vv.addEventListener('resize', sync);
    vv.addEventListener('scroll', sync);
    return () => {
      vv.removeEventListener('resize', sync);
      vv.removeEventListener('scroll', sync);
    };
  }, []);
  return box;
}

/**
 * Pastdan chiqadigan, kompyuterda oʻrtadagi oyna. Fon, ✕, Escape va Telegram «Orqaga» — yopadi.
 * `body`da chiziladi: roʻyxat paneli ichida qolsa yuqori panel uning ustida turardi.
 */
export function Sheet({
  title,
  onClose,
  closeLabel,
  children,
}: {
  title: string;
  onClose: () => void;
  closeLabel: string;
  children: ReactNode;
}) {
  const box = useAboveKeyboard();
  const dialog = useRef<HTMLDivElement>(null);
  useDialogFocus(dialog);
  useSheetBack(onClose);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);
  return createPortal(
    <div className="msg-fon u-overlay" ref={box}>
      <button type="button" className="u-dim" aria-hidden="true" tabIndex={-1} onClick={onClose} />
      <div
        ref={dialog}
        className="u-sheet"
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
      >
        <header className="u-sheet-h">
          <div>
            <h3>{title}</h3>
          </div>
          <button type="button" className="u-sheet-x" aria-label={closeLabel} onClick={onClose}>
            <Icon name="x" />
          </button>
        </header>
        {children}
      </div>
    </div>,
    document.body,
  );
}

import { type ReactNode, useEffect, useRef } from 'react';
import { useSheetBack } from '../../../sheet-back.js';
import { Icon } from './icon.js';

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

/** Pastdan chiqadigan oyna. Fon, ✕, Escape va Telegram «Orqaga» — yopadi. */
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
  useSheetBack(onClose);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div className="u-overlay" ref={box}>
      <button type="button" className="u-dim" aria-hidden="true" tabIndex={-1} onClick={onClose} />
      <div className="u-sheet" role="dialog" aria-modal="true" aria-label={title}>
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
    </div>
  );
}

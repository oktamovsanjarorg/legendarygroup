import { type ReactNode, useEffect, useId } from 'react';

interface SheetProps {
  open: boolean;
  title: string;
  onClose: () => void;
  /** Fon tugmasining nomi («Yopish») — ekran oʻquvchi uchun. */
  closeLabel: string;
  children: ReactNode;
}

/**
 * Pastdan chiqadigan oyna (docs/redesign/DESIGN.md): qisqa amal va kam ishlatiladigan menyu.
 * Fon bosilsa yoki Escape — yopiladi. Amallar roʻyxati uchun `ActionSheet` qoladi.
 */
export function Sheet({ open, title, onClose, closeLabel, children }: SheetProps) {
  const titleId = useId();
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-20 flex flex-col justify-end">
      <button
        type="button"
        aria-label={closeLabel}
        tabIndex={-1}
        onClick={onClose}
        className="absolute inset-0 bg-night/45"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="relative flex max-h-[85%] flex-col gap-4 overflow-y-auto rounded-t-[22px] bg-bg px-5 pt-2.5"
        style={{ paddingBottom: 'calc(var(--lg-safe-bottom, 0px) + 22px)' }}
      >
        <span aria-hidden className="h-1 w-10 shrink-0 self-center rounded-sm bg-border-strong" />
        <h2 id={titleId} className="font-serif text-[21px] font-semibold leading-tight text-text">
          {title}
        </h2>
        {children}
      </div>
    </div>
  );
}

import { Menu, X } from 'lucide-react';
import { type ReactNode, useEffect } from 'react';
import { SideNav, type SideNavGroup, type SideNavItem } from './side-nav.js';

interface NavDrawerProps {
  open: boolean;
  onClose: () => void;
  groups: readonly SideNavGroup[];
  active: string;
  onSelect: (item: SideNavItem) => void;
  brand?: ReactNode;
  closeLabel: string;
}

/**
 * Telefonda yon panel (egasi, 2026-12-14): chapdan suriladigan, kompyuterdagi `SideNav` bilan bir xil
 * bo'limlar. Tashqarisi yoki ✕ bosilsa, Escape yoki band tanlansa — yopiladi.
 */
export function NavDrawer(p: NavDrawerProps) {
  const { open, onClose } = p;
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex" role="dialog" aria-modal="true">
      <div className="relative h-full max-w-[85vw] shadow-xl [&>nav]:h-full">
        <SideNav
          groups={p.groups}
          active={p.active}
          brand={p.brand}
          allOpen
          onSelect={(i) => {
            onClose();
            p.onSelect(i);
          }}
        />
        <button
          type="button"
          onClick={onClose}
          aria-label={p.closeLabel}
          className="absolute top-3 right-2 grid size-9 place-items-center rounded-full text-text-muted active:bg-surface-alt"
        >
          <X size={20} aria-hidden />
        </button>
      </div>
      <button
        type="button"
        aria-label={p.closeLabel}
        tabIndex={-1}
        onClick={onClose}
        className="flex-1 bg-black/40"
      />
    </div>
  );
}

/** Yuqori chapdagi «☰» — telefonda yon panelni ochadi (pastki «Menyu» tabi oʻrniga). */
export function MenuButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className="grid size-10 place-items-center rounded-full text-text active:bg-surface-alt"
    >
      <Menu size={22} aria-hidden />
    </button>
  );
}

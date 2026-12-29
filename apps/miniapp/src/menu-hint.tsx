import { miniappMessages as t } from '@lg/i18n';
import { Menu, X } from 'lucide-react';
import { useState } from 'react';

const KEY = 'lg_menu_moved';

/** Xotira yopiq boʻlsa (eski WebView) — eslatma chiqmaydi: har ochilishda takrorlanmasin. */
function seen(): boolean {
  try {
    return localStorage.getItem(KEY) === '1';
  } catch {
    return true;
  }
}

/** «☰» oʻrniga pastki «Yana» (T-545): bir martalik eslatma, ✕ bilan yopiladi. */
export function MenuHint() {
  const [hidden, setHidden] = useState(seen);
  if (hidden) return null;
  const close = () => {
    setHidden(true);
    try {
      localStorage.setItem(KEY, '1');
    } catch {
      // Saqlanmasa — shu ochilishda yopiq turadi.
    }
  };
  return (
    <div className="mx-3.5 mt-3 flex items-center gap-3 rounded-[18px] bg-primary/10 py-1.5 pr-1.5 pl-3.5">
      <Menu className="size-5 shrink-0 text-primary" aria-hidden />
      <p className="min-w-0 flex-1 text-sm text-text">
        <b>{t.staffMore.moved}.</b> {t.staffMore.movedHint}
      </p>
      <button
        type="button"
        onClick={close}
        aria-label={t.desk.close}
        className="grid size-11 shrink-0 place-items-center rounded-full text-text-muted active:bg-primary/10"
      >
        <X className="size-5" aria-hidden />
      </button>
    </div>
  );
}

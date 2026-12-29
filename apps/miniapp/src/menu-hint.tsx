import { miniappMessages as t } from '@lg/i18n';
import { Menu, Users, X } from 'lucide-react';
import { useState } from 'react';

/** Nima koʻchgani: xodimda ☰ oʻrniga «Yana», ustozda guruhlar «Oʻquvchilar» ichida (T-557). */
const HINTS = {
  staff: {
    key: 'lg_menu_moved',
    icon: Menu,
    title: `${t.staffMore.moved}.`,
    text: t.staffMore.movedHint,
  },
  teacher: {
    key: 'lg_groups_moved',
    icon: Users,
    title: t.teacherHome.moved,
    text: '',
  },
} as const;
export type MenuHintKind = keyof typeof HINTS;

/** Xotira yopiq boʻlsa (eski WebView) — eslatma chiqmaydi: har ochilishda takrorlanmasin. */
function seen(key: string): boolean {
  try {
    return localStorage.getItem(key) === '1';
  } catch {
    return true;
  }
}

/** Boʻlim joyi oʻzgargani haqida bir martalik eslatma, ✕ bilan yopiladi (T-545). */
export function MenuHint({ kind }: { kind: MenuHintKind }) {
  const { key, icon: Icon, title, text } = HINTS[kind];
  const [hidden, setHidden] = useState(() => seen(key));
  if (hidden) return null;
  const close = () => {
    setHidden(true);
    try {
      localStorage.setItem(key, '1');
    } catch {
      // Saqlanmasa — shu ochilishda yopiq turadi.
    }
  };
  return (
    <div className="mx-3.5 mt-3 flex items-center gap-3 rounded-[18px] bg-primary/10 py-1.5 pr-1.5 pl-3.5">
      <Icon className="size-5 shrink-0 text-primary" aria-hidden />
      <p className="min-w-0 flex-1 text-sm text-text">
        <b>{title}</b> {text}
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

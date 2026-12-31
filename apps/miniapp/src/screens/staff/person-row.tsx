import { Avatar } from '@lg/ui-tg';
import type { ReactNode } from 'react';

/**
 * Odam qatori (T-560): doira, ism, izoh; oʻngda summa va tugma. Qator va tugma alohida bosiladi.
 */
export const PersonRow = (p: {
  name: string;
  subtitle?: ReactNode;
  /** Izoh rangi: qarzdorda ogohlantiruvchi. */
  tone?: 'muted' | 'warning';
  end?: ReactNode;
  /** Kompyuterda oʻngda ochilib turgan qator. */
  selected?: boolean | undefined;
  /** Boʻlmasa qator bosilmaydi (faqat oʻngdagi tugma). */
  onOpen?: (() => void) | undefined;
}) => (
  <li
    className={`flex items-center gap-2 pr-3.5 transition-colors ${p.selected ? 'bg-primary/10' : 'hover:bg-surface'}`}
  >
    <button
      type="button"
      aria-current={p.selected || undefined}
      onClick={p.onOpen}
      disabled={!p.onOpen}
      className="flex min-h-16 min-w-0 flex-1 items-center gap-3 py-2 pl-3.5 text-left active:opacity-70"
    >
      <Avatar name={p.name} />
      <span className="flex min-w-0 flex-col">
        <span className="line-clamp-2 text-base leading-snug font-semibold break-words text-text">
          {p.name}
        </span>
        {p.subtitle && (
          <span className={`text-sm ${p.tone === 'warning' ? 'text-warning' : 'text-text-muted'}`}>
            {p.subtitle}
          </span>
        )}
      </span>
    </button>
    {p.end && (
      <span className="flex shrink-0 flex-col items-end gap-1 py-2 desk:flex-row desk:items-center desk:gap-3">
        {p.end}
      </span>
    )}
  </li>
);

/** Och koʻk tugma: qator ichida «Toʻladi»; `wide` — sahifa kengligida («5 kishiga eslatish»). */
export const SoftButton = (p: {
  label: string;
  aria?: string;
  wide?: boolean;
  disabled?: boolean;
  onClick: () => void;
}) => (
  <button
    type="button"
    aria-label={p.aria}
    disabled={p.disabled}
    onClick={p.onClick}
    className={`font-semibold text-link transition-colors hover:bg-primary/20 active:opacity-70 disabled:opacity-50 disabled:hover:bg-primary/10 ${
      p.wide
        ? 'min-h-13 w-full rounded-2xl bg-primary/10 px-4 text-base'
        : 'min-h-11 rounded-xl bg-primary/10 px-3.5 text-[15px]'
    }`}
  >
    {p.label}
  </button>
);

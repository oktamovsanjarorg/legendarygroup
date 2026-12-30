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
  onOpen: () => void;
}) => (
  <li className="flex items-center gap-2 pr-3.5">
    <button
      type="button"
      onClick={p.onOpen}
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
    {p.end && <span className="flex shrink-0 flex-col items-end gap-1 py-2">{p.end}</span>}
  </li>
);

/** Qator ichidagi och koʻk tugma: «Toʻladi». */
export const SoftButton = (p: { label: string; aria?: string; onClick: () => void }) => (
  <button
    type="button"
    aria-label={p.aria}
    onClick={p.onClick}
    className="min-h-11 rounded-xl bg-primary/10 px-3.5 text-[15px] font-semibold text-link active:opacity-70"
  >
    {p.label}
  </button>
);

import { Check } from 'lucide-react';
import type { ReactNode } from 'react';

interface Props {
  checked: boolean;
  title: ReactNode;
  subtitle?: ReactNode;
  /** O'ngdagi belgi (chip). */
  after?: ReactNode;
  /** Belgilangan, lekin shu yerda o'zgarmaydi (masalan, guruhi bilan tanlangan). */
  disabled?: boolean;
  onToggle: () => void;
}

/** Belgilanadigan ro'yxat qatori (bir nechtasini tanlash): `Section` ichida, butun qator bosiladi. */
export function CheckItem({ checked, title, subtitle, after, disabled, onToggle }: Props) {
  return (
    <li className="border-b border-border last:border-0">
      <button
        type="button"
        role="checkbox"
        aria-checked={checked}
        disabled={disabled}
        onClick={onToggle}
        className="flex min-h-12 w-full items-center gap-3 px-4 py-2 text-left transition-colors hover:bg-surface active:bg-surface disabled:opacity-60 desk:min-h-11"
      >
        <span
          aria-hidden
          className={`flex size-6 shrink-0 items-center justify-center rounded-md ${checked ? 'bg-primary text-primary-text' : 'border-2 border-border bg-bg'}`}
        >
          {checked && <Check className="size-4" strokeWidth={3} />}
        </span>
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="line-clamp-2 break-words text-base text-text">{title}</span>
          {subtitle && <span className="line-clamp-2 text-sm text-text-muted">{subtitle}</span>}
        </span>
        {after && <span className="shrink-0 text-sm text-text-muted">{after}</span>}
      </button>
    </li>
  );
}

import { miniappMessages as t } from '@lg/i18n';
import { Avatar, type IconTone, StatusChip, ToneIcon } from '@lg/ui-tg';
import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';

/** Toʻlov oynasining umumiy boʻlaklari (T-560). */

/** Kim: doira, ism (yoki savol) va izoh. */
export const PersonHead = (p: { name: string; title?: string; subtitle?: string | undefined }) => (
  <header className="flex items-center gap-3 px-1">
    <Avatar name={p.name} />
    <span className="flex min-w-0 flex-1 flex-col">
      <h2 className="text-lg leading-snug font-semibold break-words text-text">
        {p.title ?? p.name}
      </h2>
      {p.subtitle && <span className="text-[15px] text-text-muted">{p.subtitle}</span>}
    </span>
  </header>
);

interface RowProps {
  icon: LucideIcon;
  tone: IconTone;
  title: string;
  subtitle: string;
  /** «Oʻzgartirish». */
  onChange?: (() => void) | undefined;
  /** Tugma oʻrnida yashil belgi: «Yangilandi». */
  badge?: string | undefined;
}

function RowEnd({ title, badge, onChange }: RowProps): ReactNode {
  if (badge) return <StatusChip tone="success">{badge}</StatusChip>;
  if (!onChange) return null;
  return (
    <button
      type="button"
      aria-label={`${title}: ${t.payPanel.change}`}
      onClick={onChange}
      className="-mr-2 min-h-11 shrink-0 px-2 text-[15px] font-semibold text-link active:opacity-60"
    >
      {t.payPanel.change}
    </button>
  );
}

/** Qiymat qatori: rangli belgi, sana, izohi va «Oʻzgartirish». */
export const ValueRow = (p: RowProps) => (
  <li className="flex min-h-14 items-center gap-3 px-3.5 py-2">
    <ToneIcon icon={p.icon} tone={p.tone} />
    <span className="flex min-w-0 flex-1 flex-col">
      <span className="text-base leading-snug font-semibold text-text">{p.title}</span>
      <span className="text-sm text-text-muted">{p.subtitle}</span>
    </span>
    <RowEnd {...p} />
  </li>
);

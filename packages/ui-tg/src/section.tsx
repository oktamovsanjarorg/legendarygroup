import { ChevronRight } from 'lucide-react';
import type { ReactNode } from 'react';

/** Bo'lim ichidagi qatorlarning yon chekkasi (`AttendanceRow` ham shuni ishlatadi). */
export const ROW_INSET = 'px-[var(--lg-inset,1rem)]';

/**
 * Bo'lim (docs/redesign/DESIGN.md «Joylashuv»): serif nom, kartasiz qatorlar, ingichka chiziq.
 * Ichki chekka `--lg-inset` (standart 16 px — mavjud ekranlar); yangi sahifa o'zi 20 px chekka berib,
 * `[--lg-inset:0px]` qo'yadi: qatorlar va chiziqlar kontent kengligida (maketdagidek).
 */
export function Section({
  title,
  footer,
  children,
}: {
  title?: string;
  footer?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="flex flex-col gap-1.5">
      {title && (
        <h2 className={`font-serif text-[19px] font-semibold leading-snug text-text ${ROW_INSET}`}>
          {title}
        </h2>
      )}
      <ul>{children}</ul>
      {footer && <div className={`text-sm text-text-muted ${ROW_INSET}`}>{footer}</div>}
    </section>
  );
}

export interface ListItemProps {
  title: ReactNode;
  subtitle?: ReactNode;
  /** Pastdagi teglar qatori (qisqartirilmaydi, oʻraladi). */
  meta?: ReactNode;
  /** Chapdagi ikon/avatar. */
  before?: ReactNode;
  /** O'ngdagi qiymat (son, chip). */
  after?: ReactNode;
  chevron?: boolean;
  onClick?: () => void;
  disabled?: boolean;
}

/** Ro'yxat qatori 60 px (kompyuterda 44); bosiladigan bo'lsa — tugma (klaviatura va ekran o'quvchi uchun). */
export function ListItem({
  title,
  subtitle,
  meta,
  before,
  after,
  chevron,
  onClick,
  disabled,
}: ListItemProps) {
  const body = (
    <>
      {before && <span className="shrink-0 text-text-muted">{before}</span>}
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="line-clamp-2 break-words text-base font-medium text-text">{title}</span>
        {subtitle && <span className="line-clamp-2 text-sm text-text-muted">{subtitle}</span>}
        {meta && <span className="mt-1 flex flex-wrap gap-1">{meta}</span>}
      </span>
      {after && (
        <span className="shrink-0 text-right text-[15px] font-semibold text-text">{after}</span>
      )}
      {chevron && (
        <ChevronRight className="size-[18px] shrink-0 text-border-strong desk:hidden" aria-hidden />
      )}
    </>
  );
  const cls = `flex min-h-[60px] w-full items-center gap-3.5 py-2.5 text-left desk:min-h-11 ${ROW_INSET}`;
  return (
    <li className="border-b border-border last:border-0">
      {onClick ? (
        <button
          type="button"
          onClick={onClick}
          disabled={disabled}
          className={`${cls} transition-colors hover:bg-surface active:bg-surface disabled:opacity-50`}
        >
          {body}
        </button>
      ) : (
        <div className={cls}>{body}</div>
      )}
    </li>
  );
}

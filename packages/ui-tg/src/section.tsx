import { ChevronRight } from 'lucide-react';
import type { ReactNode } from 'react';
import { Bar } from './bar-row.js';
import type { IconTone } from './icon-tone.js';

/** Boʻlim sarlavhasi: chapda nomi, oʻngda bitta havola («Jadval», «Batafsil») yoki izoh («oʻrtacha natija»). */
export function SectionTitle({
  children,
  action,
  note,
}: {
  children: ReactNode;
  action?: SectionAction | undefined;
  /** Oʻngdagi izoh (oʻlchov birligi): «ming soʻmda». */
  note?: string | undefined;
}) {
  return (
    <div className="flex items-baseline justify-between gap-3 px-1">
      <h2 className="min-w-0 text-[15px] font-semibold text-text-muted">{children}</h2>
      {note && <span className="shrink-0 text-sm text-text-muted">{note}</span>}
      {action && (
        <button
          type="button"
          onClick={action.onClick}
          className="-my-2.5 shrink-0 py-2.5 pl-2 text-[15px] font-semibold text-link active:opacity-60"
        >
          {action.label}
        </button>
      )}
    </div>
  );
}

export interface SectionAction {
  label: string;
  onClick: () => void;
}

/** Qatorlar orasidagi chiziq — chetidan ichkarida; qaysi `li` boʻlishidan qatʼi nazar bir xil. */
const DIVIDERS =
  '[&>li]:relative [&>li+li]:before:pointer-events-none [&>li+li]:before:absolute [&>li+li]:before:inset-x-3.5 [&>li+li]:before:top-0 [&>li+li]:before:h-px [&>li+li]:before:bg-border/70';

/** Guruhlangan blok: sarlavha (oʻngida havola), oq karta ichida roʻyxat, izoh. */
export function Section({
  title,
  action,
  note,
  footer,
  children,
}: {
  title?: string;
  action?: SectionAction | undefined;
  /** Sarlavha oʻngidagi izoh: qatorlardagi son nimaligi. */
  note?: string | undefined;
  footer?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="flex flex-col gap-2">
      {title && (
        <SectionTitle action={action} note={note}>
          {title}
        </SectionTitle>
      )}
      <ul
        className={`overflow-hidden rounded-[18px] bg-bg desk:border desk:border-border ${DIVIDERS}`}
      >
        {children}
      </ul>
      {footer && <div className="px-1 text-sm text-text-muted">{footer}</div>}
    </section>
  );
}

export interface ListItemProps {
  title: ReactNode;
  subtitle?: ReactNode;
  /** Pastdagi teglar qatori (qisqartirilmaydi, oʻraladi). */
  meta?: ReactNode;
  /** Ostidagi chiziq (0…100): natija yoki qancha bajarilgani; qiymati `after` da yoziladi. */
  bar?: { percent: number; tone: IconTone } | undefined;
  /** Chapdagi ikon/avatar. */
  before?: ReactNode;
  /** O'ngdagi qiymat (chip, summa, tugma). */
  after?: ReactNode;
  /** O'ngdagi katta son: nechta ish kutyapti; «3/11» — nechtadan nechtasi. */
  count?: number | string;
  chevron?: boolean;
  onClick?: () => void;
  disabled?: boolean;
}

/** Ro'yxat qatori ≥ 44 px; bosiladigan bo'lsa — tugma (klaviatura va ekran o'quvchi uchun). */
export function ListItem({
  title,
  subtitle,
  meta,
  bar,
  before,
  after,
  count,
  chevron,
  onClick,
  disabled,
}: ListItemProps) {
  const body = (
    <>
      {before && <span className="shrink-0 text-text-muted">{before}</span>}
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="line-clamp-2 text-base leading-snug font-semibold break-words text-text">
          {title}
        </span>
        {subtitle && <span className="line-clamp-2 text-sm text-text-muted">{subtitle}</span>}
        {meta && <span className="mt-1 flex flex-wrap gap-1">{meta}</span>}
        {bar && (
          <span className="mt-1.5 mb-0.5">
            <Bar {...bar} />
          </span>
        )}
      </span>
      {/* Uzun qiymat (sana, holat) nomni siqib qoʻymasin: eng koʻpi yarmi, qolgani oʻraladi. */}
      {after && (
        <span className="max-w-1/2 shrink-0 text-right text-sm text-text-muted">{after}</span>
      )}
      {count !== undefined && (
        <span className="shrink-0 text-lg font-bold text-text tabular-nums">{count}</span>
      )}
      {chevron && (
        <ChevronRight
          className="-mr-1 size-5 shrink-0 text-text-muted/70 desk:hidden"
          aria-hidden
        />
      )}
    </>
  );
  const cls = 'flex min-h-14 w-full items-center gap-3 px-3.5 py-2 text-left desk:min-h-12';
  return (
    <li>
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

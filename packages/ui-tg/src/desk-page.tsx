import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { type IconTone, ToneIcon } from './icon-tone.js';

/**
 * Kompyuterdagi sahifa bo'laklari (900 px dan keng): sarlavha qatori va uning tugmasi, ko'rsatkichlar
 * qatori, bitta filtr qatori. Telefonda ishlatilmaydi.
 */
export const DeskPage = ({ children }: { children: ReactNode }) => (
  <main className="flex flex-col gap-4 px-3.5 pt-3 pb-8">{children}</main>
);

/** Sarlavha chapda, amallar o'ngda o'z enida. */
export const DeskHeader = (p: { title: string; sub?: ReactNode; children?: ReactNode }) => (
  <header className="flex min-h-11 flex-wrap items-center justify-between gap-x-4 gap-y-2">
    <div className="min-w-0">
      <h1 className="text-[26px] leading-tight font-bold text-text">{p.title}</h1>
      {p.sub && <p className="mt-0.5 text-[15px] text-text-muted">{p.sub}</p>}
    </div>
    {p.children && <div className="flex flex-wrap items-center gap-2">{p.children}</div>}
  </header>
);

export function DeskButton(p: {
  icon?: LucideIcon;
  /** Ikkinchi darajali amal — oq fonda. */
  soft?: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  const color = p.soft
    ? 'border border-border bg-bg text-link hover:border-primary/40'
    : 'bg-primary text-primary-text hover:brightness-95';
  return (
    <button
      type="button"
      onClick={p.onClick}
      className={`inline-flex h-11 shrink-0 items-center gap-2 rounded-[14px] px-4 text-[15px] font-semibold whitespace-nowrap active:opacity-80 ${color}`}
    >
      {p.icon && <p.icon className="size-[18px]" aria-hidden />}
      {p.children}
    </button>
  );
}

/** Ko'rsatkichlar qatori: ko'k karta kengroq, yonidagilar balandligi teng; sig'masa qatorga o'tadi. */
export const DeskStats = ({ children }: { children: ReactNode }) => (
  <div className="flex flex-wrap items-stretch gap-3 [&>*]:min-w-[12.5rem] [&>*]:flex-1 [&>*:first-child]:min-w-[18rem] [&>*:first-child]:grow-[1.8]">
    {children}
  </div>
);

export function StatTile(p: {
  icon: LucideIcon;
  tone: IconTone;
  value: string;
  label: string;
  danger?: boolean;
  /** Qiymat — nom (guruh): keyingi qatorga oʻtadi. */
  text?: boolean;
}) {
  return (
    <div className="flex items-center gap-3.5 rounded-[18px] border border-border bg-bg px-4 py-3">
      <ToneIcon icon={p.icon} tone={p.tone} />
      <span className="flex min-w-0 flex-col">
        <b
          className={`leading-tight tabular-nums ${p.text ? 'text-lg [overflow-wrap:anywhere]' : 'text-[22px] whitespace-nowrap'} ${p.danger ? 'text-danger' : 'text-text'}`}
        >
          {p.value}
        </b>
        <span className="text-sm leading-snug text-text-muted">{p.label}</span>
      </span>
    </div>
  );
}

/** Bitta filtr qatori: qidiruv 288 px, tanlov va chiplar o'z enida; sig'masa o'raladi. */
export const DeskFilters = ({ children }: { children: ReactNode }) => (
  <div className="flex flex-wrap items-center gap-2 [&_[role=radiogroup]]:flex-wrap">
    {children}
  </div>
);

export const DeskSearch = ({ children }: { children: ReactNode }) => (
  <div className="w-72 max-w-full shrink-0 [&>div]:border [&>div]:border-border">{children}</div>
);

/** Rangli filtr belgisi: bosilsa — faqat shular. */
export function DeskChip(p: {
  on: boolean;
  tone: 'danger' | 'warning' | 'muted';
  onClick: () => void;
  children: ReactNode;
}) {
  const tone = {
    danger: 'bg-danger-bg text-danger',
    warning: 'bg-warning-bg text-warning',
    muted: 'border border-border bg-bg text-text',
  }[p.tone];
  return (
    <button
      type="button"
      aria-pressed={p.on}
      onClick={p.onClick}
      className={`h-11 rounded-full px-4 text-[15px] whitespace-nowrap hover:brightness-95 ${tone} ${p.on ? 'font-semibold ring-2 ring-current ring-inset' : ''}`}
    >
      {p.children}
    </button>
  );
}

/** Sarlavhali boʻlak: ichida jadval yoki karta (qoʻshimcha chegara qoʻshilmaydi). */
export const DeskBlock = (p: { title: string; children: ReactNode }) => (
  <section className="flex min-w-0 flex-col gap-2">
    <h2 className="px-1 text-[15px] font-semibold text-text-muted">{p.title}</h2>
    {p.children}
  </section>
);

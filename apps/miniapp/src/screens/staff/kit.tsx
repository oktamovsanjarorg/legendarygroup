import { formatPeriod, formatPhone, miniappMessages as t } from '@lg/i18n';
import { ActionSheet, ListItem, Section } from '@lg/ui-tg';
import { CalendarDays, Check, ChevronLeft, ChevronRight, Phone } from 'lucide-react';
import type { ReactNode } from 'react';

/** Xodim ekranlarining umumiy bo'laklari (Q-99). */

/** Telefon — havola (`tel:`), ilovadan chiqmasdan qo'ng'iroq. */
export const CallLink = ({ phone, name }: { phone: string; name?: string }) => (
  <a
    href={`tel:${phone}`}
    className="flex min-h-12 items-center justify-center gap-2 text-base text-link"
  >
    <Phone className="size-5" aria-hidden />
    {t.staffKit.call}: {name ?? formatPhone(phone)}
  </a>
);

/** Xavfli/qaytmas amal tasdig'i (11-ux §4.5): amal nomi tugmada. */
export function ConfirmSheet(p: {
  open: boolean;
  title: string;
  action: string;
  danger?: boolean;
  children?: ReactNode;
  onClose: () => void;
  onConfirm: () => void;
}) {
  return (
    <ActionSheet
      open={p.open}
      title={p.title}
      cancelLabel={t.staffKit.cancel}
      onClose={p.onClose}
      actions={[
        {
          label: p.action,
          tone: p.danger ? 'danger' : 'default',
          onSelect: () => {
            p.onClose();
            p.onConfirm();
          },
        },
      ]}
    >
      {p.children}
    </ActionSheet>
  );
}

/** Ko'p variantdan bittasi (Segmented sig'magan joyda). */
export function ChoiceSection<T extends string>(p: {
  title: string;
  value: T | null;
  options: readonly { value: T; label: string; hint?: string | undefined }[];
  footer?: ReactNode;
  onChange: (v: T) => void;
}) {
  return (
    <Section title={p.title} footer={p.footer}>
      {p.options.map((o) => (
        <ListItem
          key={o.value}
          title={o.label}
          subtitle={o.hint}
          after={
            o.value === p.value ? <Check className="size-5 text-link" aria-hidden /> : undefined
          }
          onClick={() => p.onChange(o.value)}
        />
      ))}
    </Section>
  );
}

const STEP =
  'flex size-11 items-center justify-center rounded-xl bg-bg text-link disabled:opacity-40';

/** Oldinga/orqaga qadam (hafta, kun, yil, oy). */
export function StepBar(p: {
  label: ReactNode;
  prevLabel: string;
  nextLabel: string;
  nextDisabled?: boolean;
  onStep: (step: -1 | 1) => void;
  /** Sanani kalendardan tanlash (yorliq bosilsa tizim kalendari ochiladi). */
  pick?: { label: string; value: string; max?: string; onPick: (ymd: string) => void };
}) {
  return (
    <div className="flex items-center justify-between gap-2">
      <button type="button" aria-label={p.prevLabel} className={STEP} onClick={() => p.onStep(-1)}>
        <ChevronLeft className="size-5" aria-hidden />
      </button>
      {p.pick ? (
        <DatePick {...p.pick}>{p.label}</DatePick>
      ) : (
        <span className="text-base font-semibold text-text">{p.label}</span>
      )}
      <button
        type="button"
        aria-label={p.nextLabel}
        className={STEP}
        disabled={p.nextDisabled}
        onClick={() => p.onStep(1)}
      >
        <ChevronRight className="size-5" aria-hidden />
      </button>
    </div>
  );
}

/** Sana yorlig'i + ko'rinmas `input[type=date]` (telefonda tizim kalendari). */
function DatePick(p: {
  label: string;
  value: string;
  max?: string;
  onPick: (ymd: string) => void;
  children: ReactNode;
}) {
  return (
    <label className="relative flex min-h-11 cursor-pointer items-center gap-1.5 rounded-xl px-3 text-base font-semibold text-text active:bg-surface">
      <CalendarDays className="size-4 text-primary" aria-hidden />
      {p.children}
      <input
        type="date"
        aria-label={p.label}
        value={p.value}
        max={p.max}
        onChange={(e) => e.target.value && p.onPick(e.target.value)}
        onClick={(e) => e.currentTarget.showPicker?.()}
        className="absolute inset-0 cursor-pointer opacity-0"
      />
    </label>
  );
}

/** Oy almashtirgich (`YYYY-MM`); joriy oydan keyingisi yo'q. */
export const PeriodBar = (p: {
  period: string;
  current: string;
  onStep: (step: -1 | 1) => void;
}) => (
  <StepBar
    label={formatPeriod(p.period)}
    prevLabel={t.staffKit.prevMonth}
    nextLabel={t.staffKit.nextMonth}
    nextDisabled={p.period >= p.current}
    onStep={p.onStep}
  />
);

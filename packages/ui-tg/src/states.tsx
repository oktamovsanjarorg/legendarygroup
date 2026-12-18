import { miniappMessages as t } from '@lg/i18n';
import type { ReactNode } from 'react';

/**
 * 5 holat, Mini App varianti (11-ux §4.6, docs/redesign/mockups/ilova-10): rasm va ikonkasiz —
 * serif sarlavha, nima qachon chiqishi yoki nima qilish mumkinligi, bitta amal. Teginish ≥ 44 px.
 * Ekranning asosiy amali (masalan, "Qayta urinish") ham ichki tugma — u "Orqaga" emas.
 */

export function Skeleton({ className = '' }: { className?: string }) {
  return <div className={`animate-pulse rounded-lg bg-surface ${className}`} aria-hidden />;
}

/** Sahifa shakli: sarlavha va har xil uzunlikdagi qatorlar. */
const LINES = ['w-[90%]', 'w-[70%]', 'w-[85%]', 'w-3/5', 'w-3/4'] as const;

export function LoadingState({ rows = 4 }: { rows?: number }) {
  return (
    <div className="flex flex-col gap-4 p-5" role="status" aria-label={t.states.loading}>
      <Skeleton className="h-[30px] w-3/5" />
      {Array.from({ length: rows }, (_, i) => (
        <Skeleton key={i} className={`h-4 ${LINES[i % LINES.length]}`} />
      ))}
    </div>
  );
}

export function InlineButton({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="min-h-11 rounded-lg px-4 text-base font-semibold text-link active:opacity-60"
    >
      {children}
    </button>
  );
}

/**
 * Kontent ichidagi asosiy tugma (Q-113): faqat tab ildiz ekranlarida, MainButton o'rniga —
 * MainButton u yerda pastki menyu ostida chiqib, menyuni siljitadi. Ichki ekranlarda — MainButton.
 */
export function PrimaryButton(p: { onClick: () => void; disabled?: boolean; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={p.onClick}
      disabled={p.disabled}
      className="min-h-[50px] w-full rounded-[14px] bg-primary px-4 text-base font-semibold text-primary-text active:opacity-80 disabled:opacity-60"
    >
      {p.children}
    </button>
  );
}

interface ShellProps {
  /** Koʻrsatilmaydi (redesign: holatlar ikonkasiz); chaqiruvchilar koʻchirilgach R-17 da olib tashlanadi. */
  icon?: ReactNode;
  title: string;
  hint?: string;
  children?: ReactNode;
}

export function StateShell({ title, hint, children }: ShellProps) {
  return (
    <div className="flex min-h-[60vh] flex-col items-start justify-center gap-2.5 px-5 py-5">
      <h2 className="font-serif text-2xl font-semibold leading-tight text-text">{title}</h2>
      {hint && <p className="text-base text-text-muted">{hint}</p>}
      {children}
    </div>
  );
}

/** Matnli tugma (`InlineButton`, ichki chekkasi 16 px) sarlavha bilan bir chiziqda tursin. */
const LINK_EDGE = '-ml-4';

export function EmptyState({
  title,
  hint,
  action,
}: {
  title: string;
  hint?: string;
  action?: ReactNode;
}) {
  return (
    <StateShell title={title} hint={hint}>
      {action && <div className={LINK_EDGE}>{action}</div>}
    </StateShell>
  );
}

interface ErrorProps {
  message: string;
  requestId?: string;
  onRetry?: () => void;
}

export function ErrorState({ message, requestId, onRetry }: ErrorProps) {
  return (
    <StateShell title={message}>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="mt-2 min-h-[50px] rounded-[14px] bg-primary px-[18px] text-base font-semibold text-primary-text active:opacity-80"
        >
          {t.states.retry}
        </button>
      )}
      {requestId && (
        <details className="text-sm text-text-muted">
          <summary>{t.states.details}</summary>
          <code>{requestId}</code>
        </details>
      )}
    </StateShell>
  );
}

export function ForbiddenState({ onHome }: { onHome?: () => void }) {
  return (
    <StateShell title={t.states.forbiddenTitle}>
      {onHome && (
        <div className={LINK_EDGE}>
          <InlineButton onClick={onHome}>{t.states.forbiddenAction}</InlineButton>
        </div>
      )}
    </StateShell>
  );
}

/** Tarmoq yo'q — yuqorida ingichka tun rangli chiziq (11-ux §4.7), ikonkasiz. */
export function OfflineBanner() {
  return (
    <div role="status" className="bg-night px-4 py-[5px] text-center text-[13px] text-night-text">
      {t.states.offline}
    </div>
  );
}

import { formatTime, miniappMessages as t } from '@lg/i18n';
import { CheckCircle2, ClipboardCheck, FileText, type LucideIcon, WifiOff } from 'lucide-react';
import { useEffect, useRef } from 'react';
import type { countMarks, LessonSummary } from './lesson-form.js';

const l = t.lesson;

/** Saqlangach xulosa roʻyxat tepasida chiqadi: «Saqlash» pastda bosilgan, shu yerga koʻtariladi. */
export function SummaryCard({ s }: { s: LessonSummary }) {
  const ref = useRef<HTMLDivElement>(null);
  // Yangi Chrome'da `scrollIntoView` Promise qaytaradi — effektdan chiqmasin.
  useEffect(() => {
    void ref.current?.scrollIntoView?.({ block: 'center', behavior: 'smooth' });
  }, [s]);
  const Icon = s.offline ? WifiOff : CheckCircle2;
  const came =
    s.present === s.total
      ? l.allCame
      : l.came.replace('{present}', String(s.present)).replace('{total}', String(s.total));
  const lines = [
    came,
    s.absent.length > 0 && l.absentNames.replace('{names}', s.absent.join(', ')),
    s.grades !== null && (s.grades > 0 ? l.grades.replace('{n}', String(s.grades)) : l.noGrades),
    s.comments > 0 && l.comments.replace('{n}', String(s.comments)),
    s.offline
      ? l.summaryOffline
      : s.quietUntil && s.absent.length > 0 && l.notify.replace('{time}', formatTime(s.quietUntil)),
  ].filter((x): x is string => Boolean(x));
  return (
    <div
      ref={ref}
      role="status"
      className={`flex gap-3 rounded-2xl p-3 ${s.offline ? 'bg-warning-bg text-warning' : 'bg-success-bg text-success'}`}
    >
      <Icon className="mt-0.5 size-5 shrink-0" aria-hidden />
      <div className="flex min-w-0 flex-col gap-1 text-sm">
        <p className="font-semibold">{l.summaryTitle}</p>
        {lines.map((x) => (
          <p key={x}>{x}</p>
        ))}
      </div>
    </div>
  );
}

const Count = ({ n, label, tone = '' }: { n: number; label: string; tone?: string }) => (
  <span className="whitespace-nowrap">
    <b className={`text-lg font-bold tabular-nums ${tone}`}>{n}</b> {label}
  </span>
);

/** Roʻyxat ustidagi sanoq («44 keldi · 1 kelmadi · 1 kechikdi») va izoh qanday yozilishi. */
export function Counts(p: { marks: ReturnType<typeof countMarks>; grades: number; hint: boolean }) {
  const { marks } = p;
  return (
    <div className="flex flex-col gap-1 px-1 text-text">
      <p className="flex flex-wrap items-baseline gap-x-4 gap-y-0.5 text-base">
        <Count n={marks.present} label={l.countCame} tone="text-success" />
        <Count n={marks.absent} label={l.countAbsent} tone="text-danger" />
        <Count n={marks.late} label={l.countLate} />
        {marks.excused > 0 && <Count n={marks.excused} label={l.countExcused} />}
        {p.grades > 0 && <Count n={p.grades} label={l.countGrades} />}
      </p>
      {p.hint && <p className="text-[15px] text-text-muted">{l.tapName}</p>}
    </div>
  );
}

const LinkButton = (p: {
  icon: LucideIcon;
  label: string;
  disabled: boolean;
  onClick: () => void;
}) => (
  <button
    type="button"
    disabled={p.disabled}
    onClick={p.onClick}
    className="flex min-h-[46px] min-w-0 flex-1 items-center justify-center gap-2 rounded-2xl bg-bg px-2 desk:border desk:border-border desk:hover:border-primary/40 text-[15px] leading-tight font-semibold text-link active:bg-surface-alt disabled:text-text-muted disabled:opacity-60"
  >
    <p.icon className="size-5 shrink-0" aria-hidden />
    {p.label}
  </button>
);

/** Roʻyxat ostidagi ikki tugma; saqlanmagan oʻzgarish boʻlsa — avval saqlash soʻraladi. */
export function LessonLinks(p: { onTest?: () => void; onResults?: () => void; dirty: boolean }) {
  if (!p.onTest && !p.onResults) return null;
  return (
    <div className="flex flex-col gap-1.5 desk:mx-auto desk:w-full desk:max-w-md">
      <div className="flex gap-2">
        {p.onTest && (
          <LinkButton
            icon={ClipboardCheck}
            label={t.quickTest.open}
            disabled={p.dirty}
            onClick={p.onTest}
          />
        )}
        {p.onResults && (
          <LinkButton icon={FileText} label={l.results} disabled={p.dirty} onClick={p.onResults} />
        )}
      </div>
      {p.dirty && <p className="text-center text-sm text-text-muted">{l.saveFirst}</p>}
    </div>
  );
}

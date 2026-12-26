import type { GradedKind } from '@lg/contracts';
import { formatTime, miniappMessages as t } from '@lg/i18n';
import { InlineButton, Segmented } from '@lg/ui-tg';
import { CheckCircle2, FileText, WifiOff } from 'lucide-react';
import type { LessonSummary } from './lesson-form.js';

const l = t.lesson;

export function SummaryCard({ s }: { s: LessonSummary }) {
  const Icon = s.offline ? WifiOff : CheckCircle2;
  const came =
    s.present === s.total
      ? l.allCame
      : l.came.replace('{present}', String(s.present)).replace('{total}', String(s.total));
  const lines = [
    came,
    s.absent.length > 0 && l.absentNames.replace('{names}', s.absent.join(', ')),
    s.grades !== null && (s.grades > 0 ? l.grades.replace('{n}', String(s.grades)) : l.noGrades),
    s.offline
      ? l.summaryOffline
      : s.quietUntil && s.present < s.total && l.notify.replace('{time}', formatTime(s.quietUntil)),
  ].filter((x): x is string => Boolean(x));
  return (
    <div
      role="status"
      className={`mx-4 flex gap-3 rounded-xl p-3 ${s.offline ? 'bg-warning-bg text-warning' : 'bg-success-bg text-success'}`}
    >
      <Icon className="mt-0.5 size-5 shrink-0" aria-hidden />
      <div className="flex flex-col gap-1 text-sm">
        <p className="font-semibold">{l.summaryTitle}</p>
        {lines.map((x) => (
          <p key={x}>{x}</p>
        ))}
      </div>
    </div>
  );
}

export function QuickTestLink({ onClick }: { onClick?: () => void }) {
  if (!onClick) return null;
  return (
    <div className="px-4">
      <InlineButton onClick={onClick}>{t.quickTest.open}</InlineButton>
    </div>
  );
}

/** «Saqlash» ustidagi havola; saqlanmagan oʻzgarish boʻlsa — avval saqlash soʻraladi. */
export function ResultsLink({ onClick, dirty }: { onClick?: () => void; dirty: boolean }) {
  if (!onClick) return null;
  return (
    <div className="px-4 text-center">
      {dirty ? (
        <p className="flex min-h-11 items-center justify-center text-sm text-text-muted">
          {l.resultsAfterSave}
        </p>
      ) : (
        <InlineButton onClick={onClick}>
          {/* T-248: emoji oʻrniga lucide ikonka (design-system §2) — hamma telefonda bir xil */}
          <span className="inline-flex items-center gap-1.5">
            <FileText className="size-5" aria-hidden />
            {l.results}
          </span>
        </InlineButton>
      )}
    </div>
  );
}

export function KindPicker(p: {
  kinds: readonly GradedKind[];
  value: GradedKind;
  onChange: (k: GradedKind) => void;
}) {
  if (p.kinds.length < 2) return null;
  return (
    <div className="px-4">
      <Segmented
        label={t.grades.kind}
        value={p.value}
        options={p.kinds.map((k) => ({ value: k, label: t.student.gradeKinds[k] }))}
        onChange={p.onChange}
      />
    </div>
  );
}

/** Yuqoridagi ogohlantirishlar: xulosa, davomat qulfi, baho muddati. */
export function Notices(p: {
  summary: LessonSummary | null;
  attendanceLocked?: string;
  gradesLocked: boolean;
}) {
  const box = 'mx-4 rounded-xl bg-surface-alt p-3 text-sm text-text';
  return (
    <>
      {p.summary && <SummaryCard s={p.summary} />}
      {p.attendanceLocked && <p className={box}>{p.attendanceLocked}</p>}
      {p.gradesLocked && <p className={box}>{l.gradesLocked}</p>}
    </>
  );
}

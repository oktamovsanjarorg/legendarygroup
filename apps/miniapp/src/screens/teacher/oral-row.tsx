import { ORAL_NOTE_MAX } from '@lg/contracts';
import { miniappMessages as t } from '@lg/i18n';
import { CheckCircle2, MessageSquareText, XCircle } from 'lucide-react';

export interface OralRowValue {
  studentId: string;
  fullName: string;
  passed: boolean | null;
  note: string;
}

interface Props {
  row: OralRowValue;
  disabled?: boolean;
  noteOpen: boolean;
  onMark: (passed: boolean | null) => void;
  onNote: (note: string) => void;
  onToggleNote: () => void;
}

const PILL =
  'flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-xl border text-sm font-semibold transition-colors disabled:opacity-50';

/** Bitta o'quvchi: «O'tdi» / «O'tmadi» bir bosishda (qayta bosilsa — belgisiz), ixtiyoriy izoh. */
export function OralRow({ row, disabled, noteOpen, onMark, onNote, onToggleNote }: Props) {
  const pick = (v: boolean) => onMark(row.passed === v ? null : v);
  const on = (v: boolean) => row.passed === v;
  return (
    <li className="flex flex-col gap-2 border-b border-border px-4 py-3 last:border-0">
      <div className="flex items-center justify-between gap-2">
        <span className="min-w-0 truncate text-base text-text">{row.fullName}</span>
        <button
          type="button"
          aria-label={`${t.oral.addNote}: ${row.fullName}`}
          aria-pressed={noteOpen}
          onClick={onToggleNote}
          disabled={disabled}
          className={`flex size-9 shrink-0 items-center justify-center rounded-full ${row.note ? 'text-primary' : 'text-text-muted'} active:bg-surface disabled:opacity-50`}
        >
          <MessageSquareText className="size-5" aria-hidden />
        </button>
      </div>
      <div className="flex gap-2">
        <button
          type="button"
          aria-pressed={on(true)}
          disabled={disabled}
          onClick={() => pick(true)}
          className={`${PILL} ${on(true) ? 'border-success bg-success-bg text-success' : 'border-border bg-bg text-text-muted'}`}
        >
          <CheckCircle2 className="size-5" aria-hidden />
          {t.oral.passed}
        </button>
        <button
          type="button"
          aria-pressed={on(false)}
          disabled={disabled}
          onClick={() => pick(false)}
          className={`${PILL} ${on(false) ? 'border-danger bg-danger-bg text-danger' : 'border-border bg-bg text-text-muted'}`}
        >
          <XCircle className="size-5" aria-hidden />
          {t.oral.failed}
        </button>
      </div>
      {(noteOpen || row.note) && (
        <input
          type="text"
          aria-label={`${t.oral.note}: ${row.fullName}`}
          placeholder={t.oral.notePlaceholder}
          maxLength={ORAL_NOTE_MAX}
          value={row.note}
          disabled={disabled}
          onChange={(e) => onNote(e.target.value)}
          className="min-h-10 rounded-lg border border-border bg-bg px-3 text-sm text-text placeholder:text-text-muted"
        />
      )}
    </li>
  );
}

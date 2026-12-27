import { miniappMessages as t } from '@lg/i18n';
import { ActionSheet } from '@lg/ui-tg';
import { LATE_CHOICES } from './attendance-marks.js';

interface Props {
  name: string | null;
  onPick: (minutes: number) => void;
  onClose: () => void;
}

/** «Kechikdi» daqiqasi (MT-02) — klaviaturasiz. */
export function LateSheet({ name, onPick, onClose }: Props) {
  return (
    <ActionSheet
      open={name !== null}
      title={name ?? undefined}
      cancelLabel={t.attendance.cancel}
      onClose={onClose}
      actions={[]}
    >
      <div className="flex flex-col gap-2 border-t border-border px-4 py-3">
        <p className="text-sm text-text-muted">{t.attendance.lateMinutesPrompt}</p>
        <div className="grid grid-cols-6 gap-2">
          {LATE_CHOICES.map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => onPick(n)}
              className="min-h-11 rounded-lg bg-warning-bg text-base font-semibold tabular-nums text-warning active:opacity-70"
            >
              {n}
            </button>
          ))}
        </div>
      </div>
    </ActionSheet>
  );
}

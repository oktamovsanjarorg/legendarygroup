import { miniappMessages as t } from '@lg/i18n';
import { BottomSheet, ToneIcon } from '@lg/ui-tg';
import { CircleAlert } from 'lucide-react';

const m = t.onlineTest;
const SHOWN = 12;

/** «3, 4 va 5»; koʻp boʻlsa — boshi va «…». */
export function blankListText(list: readonly number[]): string {
  if (list.length > SHOWN) return `${list.slice(0, SHOWN).join(', ')}…`;
  if (list.length < 2) return list.join('');
  return `${list.slice(0, -1).join(', ')}${m.listAnd}${String(list.at(-1))}`;
}

interface Props {
  total: number;
  /** Javobsiz savol raqamlari. */
  blank: readonly number[];
  offline: boolean;
  submitting: boolean;
  onSubmit: () => void;
  onClose: () => void;
}

const BUTTON = 'min-h-12 flex-1 rounded-xl px-3 text-base font-semibold disabled:opacity-60';

/** Topshirish tasdigʻi (T-610): javobsiz savollar aytiladi; asosiy tugma — davom etish. */
export function SubmitSheet(p: Props) {
  const blank = p.blank.length;
  return (
    <BottomSheet label={m.confirmTitle} onClose={p.onClose}>
      <div className="flex items-center gap-3">
        <ToneIcon icon={CircleAlert} tone="amber" />
        <div className="min-w-0">
          <h2 className="text-lg font-bold text-text">{m.confirmTitle}</h2>
          <p className="text-sm text-text-muted">
            {m.confirmCount
              .replace('{total}', String(p.total))
              .replace('{done}', String(p.total - blank))}
          </p>
        </div>
      </div>
      {blank > 0 && (
        <div className="rounded-xl bg-surface-alt px-4 py-3">
          <p className="font-semibold text-text">{m.blankCount.replace('{n}', String(blank))}</p>
          <p className="text-sm break-words text-warning">
            {m.blankList.replace('{list}', blankListText(p.blank))}
          </p>
        </div>
      )}
      {p.offline && <p className="text-sm text-warning">{m.submitOffline}</p>}
      <div className="flex gap-2.5">
        <button
          type="button"
          disabled={p.submitting}
          onClick={p.onSubmit}
          className={`${BUTTON} bg-surface-alt text-link`}
        >
          {blank > 0 ? m.submitAnyway : m.submit}
        </button>
        <button
          type="button"
          onClick={p.onClose}
          className={`${BUTTON} bg-primary text-primary-text`}
        >
          {m.keepGoing}
        </button>
      </div>
    </BottomSheet>
  );
}

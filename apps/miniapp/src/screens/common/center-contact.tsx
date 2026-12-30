import type { PublicSettings } from '@lg/contracts';
import { formatPhone, miniappMessages as t } from '@lg/i18n';
import { ActionSheet, ToneIcon } from '@lg/ui-tg';
import { MapPin, Phone } from 'lucide-react';

const c = t.centerContact;

export type CenterInfo = Pick<PublicSettings['centerInfo'], 'name' | 'phone' | 'address'>;

const ROW = 'flex min-h-14 items-center gap-3 border-t border-border px-4 py-2';

/** «Markaz bilan bogʻlanish»: telefoni (bosilsa — qoʻngʻiroq), manzili va yozish. */
export function CenterContactSheet(p: {
  /** `undefined` — hali kelmoqda. */
  info: CenterInfo | undefined;
  error: string | null;
  writeLabel: string;
  onWrite: () => void;
  onClose: () => void;
}) {
  const { info } = p;
  return (
    <ActionSheet
      open
      title={info?.name ?? c.title}
      cancelLabel={c.close}
      onClose={p.onClose}
      actions={[{ label: p.writeLabel, onSelect: p.onWrite }]}
    >
      {p.error && (
        <p role="alert" className="mx-4 mb-3 rounded-xl bg-danger-bg p-3 text-sm text-danger">
          {p.error}
        </p>
      )}
      {!info && !p.error && (
        <p role="status" className="px-4 pb-4 text-center text-sm text-text-muted">
          {t.states.loading}
        </p>
      )}
      {info?.phone && (
        <a href={`tel:${info.phone}`} className={`${ROW} active:bg-surface`}>
          <ToneIcon icon={Phone} tone="green" />
          <span className="flex min-w-0 flex-col">
            <span className="font-semibold text-text">{c.call}</span>
            <span className="text-sm text-text-muted tabular-nums">{formatPhone(info.phone)}</span>
          </span>
        </a>
      )}
      {info?.address && (
        <p className={ROW}>
          <ToneIcon icon={MapPin} tone="slate" />
          <span className="min-w-0 break-words text-text">{info.address}</span>
        </p>
      )}
    </ActionSheet>
  );
}

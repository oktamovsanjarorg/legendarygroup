import type { UtestSyncResult } from '@lg/contracts';
import { formatDateTime, miniappMessages as t } from '@lg/i18n';
import { CopyField, InlineButton, ListItem, Section } from '@lg/ui-tg';
import { RefreshCw } from 'lucide-react';

interface Props {
  code: string;
  link: string | null;
  syncedAt: Date | null;
  /** E'lon qilinmagan va asosiy ustoz — yangilash mumkin. */
  canRefresh: boolean;
  refreshing?: boolean;
  /** Oxirgi qo'lda yangilash natijasi (shu sessiyada). */
  result?: UtestSyncResult | null;
  onRefresh: () => void;
  copy?: (text: string) => Promise<void>;
}

const fill = (s: string, v: Record<string, number>) =>
  Object.entries(v).reduce((acc, [k, n]) => acc.replace(`{${k}}`, String(n)), s);

/** MT-08 ustidagi utest paneli (T-198, ADR 0010): havola, yangilash, topilmaganlar. */
export function UtestPanel(p: Props) {
  const unmatched = p.result?.unmatched ?? [];
  return (
    <div className="flex flex-col gap-3">
      <Section
        title={`${t.utest.panelTitle} · ${p.code}`}
        footer={p.canRefresh ? t.utest.autoSync : undefined}
      >
        {p.link && (
          <li className="p-1">
            <CopyField
              value={p.link}
              caption={t.utest.studentLinkHint}
              copyLabel={t.utest.copy}
              copiedLabel={t.utest.copied}
              copy={p.copy}
            />
          </li>
        )}
        <li className="flex items-center justify-between gap-2 px-4 py-2">
          <span className="text-sm text-text-muted">
            {p.syncedAt
              ? t.utest.syncedAt.replace('{time}', formatDateTime(p.syncedAt))
              : t.utest.neverSynced}
          </span>
          {p.canRefresh && (
            <InlineButton onClick={() => !p.refreshing && p.onRefresh()}>
              <span className="flex items-center gap-1">
                <RefreshCw className={`size-4 ${p.refreshing ? 'animate-spin' : ''}`} aria-hidden />
                {t.utest.refresh}
              </span>
            </InlineButton>
          )}
        </li>
      </Section>
      {p.result && (
        <p role="status" className="mx-2 rounded-xl bg-surface-alt p-3 text-sm text-text">
          {p.result.hidden
            ? t.utest.hidden
            : fill(t.utest.syncSummary, {
                imported: p.result.imported,
                updated: p.result.updated,
                unchanged: p.result.unchanged,
              })}
        </p>
      )}
      {unmatched.length > 0 && (
        <Section
          title={t.utest.unmatchedTitle.replace('{n}', String(unmatched.length))}
          footer={t.utest.unmatchedHint}
        >
          {unmatched.map((u, i) => (
            <ListItem key={`${u.name}-${i}`} title={u.name} />
          ))}
        </Section>
      )}
    </div>
  );
}

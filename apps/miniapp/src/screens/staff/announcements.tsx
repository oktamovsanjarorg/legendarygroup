import {
  type AnnouncementItem,
  type AnnouncementStats,
  type NotificationStatus,
} from '@lg/contracts';
import { formatDateTime, miniappMessages as t } from '@lg/i18n';
import { type ChipTone, EmptyState, ListItem, Section, StatusChip, useMainButton } from '@lg/ui-tg';
import { Screen } from './form-kit.js';

export { AnnFormView, type AnnFormViewProps } from './announcement-form.js';

const c = t.staffAnn;

const delivered = (x: AnnouncementItem) =>
  x.status === 'processing'
    ? c.processing
    : x.status === 'scheduled'
      ? c.scheduledFor.replace('{at}', formatDateTime(new Date(x.scheduledAt ?? x.createdAt)))
      : x.status === 'cancelled'
        ? c.cancelled
        : x.deliverAt
          ? c.morning
          : c.delivered
              .replace('{n}', String(x.sentCount))
              .replace('{total}', String(x.totalRecipients));

/** MS-15 Eʼlonlar ro'yxati (T-139). */
export function AnnouncementsView(p: {
  items: readonly AnnouncementItem[];
  onOpen: (x: AnnouncementItem) => void;
  onAdd: () => void;
}) {
  useMainButton({ text: c.add, onClick: p.onAdd });
  if (p.items.length === 0)
    return (
      <Screen title={c.title}>
        <EmptyState title={c.empty} hint={c.emptyHint} />
      </Screen>
    );
  return (
    <Screen title={c.title}>
      <Section>
        {p.items.map((x) => (
          <ListItem
            key={x.id}
            title={x.title}
            subtitle={`${c.audiences[x.targetType]} · ${formatDateTime(new Date(x.createdAt))}`}
            after={<span className="text-sm text-text-muted">{delivered(x)}</span>}
            chevron
            onClick={() => p.onOpen(x)}
          />
        ))}
      </Section>
    </Screen>
  );
}

const TONES: Record<NotificationStatus, ChipTone> = {
  queued: 'info',
  sent: 'success',
  failed: 'danger',
  blocked: 'warning',
};

function Report({ stats }: { stats: AnnouncementStats }) {
  const rows: [string, number, ChipTone][] = [
    [c.reportSent, stats.sentCount, 'success'],
    [c.reportFailed, stats.failedCount, 'danger'],
    [c.reportBlocked, stats.blockedCount, 'warning'],
    [c.reportQueued, stats.queuedCount, 'info'],
  ];
  return (
    <Section title={c.report}>
      {rows
        .filter(([, n]) => n > 0 || stats.totalRecipients === 0)
        .map(([label, n, tone]) => (
          <ListItem key={label} title={label} after={<StatusChip tone={tone}>{n}</StatusChip>} />
        ))}
    </Section>
  );
}

/** Bitta eʼlon: hisobot (yetdi / yetmadi / bloklagan), kimga yetdi, kimga yo'q (qo'ng'iroq uchun telefon). */
export function AnnouncementView({
  stats,
  onCancel,
}: {
  stats: AnnouncementStats;
  /** Rejalashtirilgan, hali ketmagan eʼlonni bekor qilish. */
  onCancel?: () => void;
}) {
  const scheduled = stats.status === 'scheduled';
  useMainButton({
    text: c.cancelScheduled,
    visible: scheduled && !!onCancel,
    onClick: onCancel ?? (() => undefined),
  });
  return (
    <Screen
      title={stats.title}
      subtitle={
        scheduled
          ? c.scheduledFor.replace('{at}', formatDateTime(new Date(stats.scheduledAt ?? '')))
          : stats.status === 'cancelled'
            ? c.cancelled
            : stats.deliverAt
              ? c.morning
              : c.delivered
                  .replace('{n}', String(stats.sentCount))
                  .replace('{total}', String(stats.totalRecipients))
      }
    >
      <Report stats={stats} />
      <Section title={c.recipients}>
        {stats.recipients.map((r) => (
          <ListItem
            key={r.id}
            title={r.recipientName}
            subtitle={
              r.recipientPhone && r.status !== 'sent' ? (
                <a className="text-link" href={`tel:${r.recipientPhone}`}>
                  {r.recipientPhone}
                </a>
              ) : undefined
            }
            after={<StatusChip tone={TONES[r.status]}>{c.status[r.status]}</StatusChip>}
          />
        ))}
      </Section>
    </Screen>
  );
}

import type { AuditLogItem, StaffActivityItem, SuspiciousActivityItem } from '@lg/contracts';
import { miniappMessages as t } from '@lg/i18n';
import {
  Avatar,
  EmptyState,
  InlineButton,
  ListItem,
  Section,
  Segmented,
  ToneIcon,
} from '@lg/ui-tg';
import type { ReactNode } from 'react';
import {
  actionLabel,
  auditLook,
  dayTitle,
  headline,
  targetText,
  timeText,
} from '../../data/audit-look.js';
import type { AuditFilter } from '../../data/staff-audit.js';
import { EmptyRow, Screen } from './form-kit.js';

const c = t.audit;
export type AuditTab = keyof typeof c.tabs;
const TABS: readonly AuditTab[] = ['log', 'suspicious', 'staff'];
const FILTERS = Object.keys(c.filters) as AuditFilter[];

/** MS-33 Audit (T-162): uch bo'lim — hammasi, shubhali, xodimlar. */
export function AuditScreen(p: {
  tab: AuditTab;
  onTab: (x: AuditTab) => void;
  suspicious?: number;
  action?: ReactNode;
  children: ReactNode;
}) {
  const label = (x: AuditTab) =>
    x === 'suspicious' && p.suspicious ? `${c.tabs[x]} ${p.suspicious}` : c.tabs[x];
  return (
    <Screen title={c.title} action={p.action} narrow>
      <Segmented<AuditTab>
        label={c.tabLabel}
        value={p.tab}
        options={TABS.map((value) => ({ value, label: label(value) }))}
        onChange={p.onTab}
      />
      {p.children}
    </Screen>
  );
}

/** Kunlar boʻyicha — server tartibi saqlanadi. */
function byDay(items: readonly AuditLogItem[], today: string) {
  const days = new Map<string, AuditLogItem[]>();
  for (const x of items) {
    const title = dayTitle(x.timestamp, today);
    days.set(title, [...(days.get(title) ?? []), x]);
  }
  return [...days];
}

function LogRow({ item: x, onOpen }: { item: AuditLogItem; onOpen: (x: AuditLogItem) => void }) {
  const look = auditLook(x.action);
  const value = headline(x);
  return (
    <ListItem
      before={<ToneIcon icon={look.icon} tone={look.tone} />}
      title={actionLabel(x.action)}
      subtitle={[x.userName, targetText(x)].filter(Boolean).join(' · ')}
      after={value && <span className="font-bold whitespace-nowrap text-text">{value}</span>}
      chevron={!value}
      onClick={() => onOpen(x)}
    />
  );
}

export function AuditLogList(p: {
  items: readonly AuditLogItem[];
  /** `YYYY-MM-DD` — «Bugun» va «Kecha» sarlavhalari uchun. */
  today: string;
  filter: AuditFilter;
  hasMore: boolean;
  onFilter: (f: AuditFilter) => void;
  onMore: () => void;
  onOpen: (x: AuditLogItem) => void;
}) {
  return (
    <>
      <div role="group" aria-label={c.filter} className="flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <button
            key={f}
            type="button"
            aria-pressed={p.filter === f}
            className={`min-h-11 rounded-full px-4 text-sm ${p.filter === f ? 'bg-primary font-semibold text-primary-text' : 'bg-bg text-text'}`}
            onClick={() => p.onFilter(f)}
          >
            {c.filters[f]}
          </button>
        ))}
      </div>
      {p.items.length === 0 && <EmptyState title={c.empty} />}
      {byDay(p.items, p.today).map(([title, items]) => (
        <Section key={title} title={title}>
          {items.map((x) => (
            <LogRow key={x.id} item={x} onOpen={p.onOpen} />
          ))}
        </Section>
      ))}
      {p.hasMore && <InlineButton onClick={p.onMore}>{t.staffKit.more}</InlineButton>}
    </>
  );
}

export function SuspiciousList(p: {
  items: readonly SuspiciousActivityItem[];
  today: string;
  onOpen: (id: string) => void;
}) {
  if (p.items.length === 0) return <EmptyState title={c.suspiciousEmpty} />;
  return (
    <Section>
      {p.items.map((x) => (
        <ListItem
          key={x.id}
          before={
            <ToneIcon
              icon={auditLook(x.action).icon}
              tone={x.riskLevel === 'high' ? 'red' : 'amber'}
            />
          }
          title={x.title}
          subtitle={`${x.userName} · ${actionLabel(x.action)} · ${timeText(x.timestamp, p.today)}`}
          chevron
          onClick={() => p.onOpen(x.id)}
        />
      ))}
    </Section>
  );
}

/** Oʻngdagi son — shu oy kiritilgan toʻlovlar; qaror qabul qilgan boʻlsa, ostida. */
export function StaffActivityList({ items }: { items: readonly StaffActivityItem[] }) {
  return (
    <>
      <Section>
        {items.length === 0 && <EmptyRow text={c.empty} />}
        {items.map((x) => (
          <ListItem
            key={x.staffId}
            before={<Avatar name={x.staffName} />}
            title={x.staffName}
            subtitle={[
              t.roles[x.role],
              x.approvalsCount > 0 &&
                c.approvals
                  .replace('{n}', String(x.approvalsCount))
                  .replace('{t}', x.avgResponseTimeFormatted),
            ]
              .filter(Boolean)
              .join(' · ')}
            after={<span className="font-bold text-text">{x.paymentsCount}</span>}
          />
        ))}
      </Section>
      {items.length > 0 && <p className="px-2 text-sm text-text-muted">{c.countHint}</p>}
    </>
  );
}

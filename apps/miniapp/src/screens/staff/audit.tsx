import type { AuditLogItem, StaffActivityItem, SuspiciousActivityItem } from '@lg/contracts';
import { formatDateTime, miniappMessages as t } from '@lg/i18n';
import { EmptyState, InlineButton, ListItem, Section, Segmented, StatusChip } from '@lg/ui-tg';
import type { ReactNode } from 'react';
import { type AuditFilter, diffText } from '../../data/staff-audit.js';
import { EmptyRow, InfoSection, Screen } from './form-kit.js';
import { PeriodBar } from './kit.js';

const c = t.audit;
export type AuditTab = keyof typeof c.tabs;
const TABS: readonly AuditTab[] = ['log', 'suspicious', 'staff'];
const FILTERS = Object.keys(c.filters) as AuditFilter[];
const when = (iso: string) => formatDateTime(new Date(iso));
export const actionLabel = (code: string): string =>
  (t.auditActions as Record<string, string>)[code] ?? code;

/** Dasturchi uchun maydonlar (ichki raqamlar, fayl izi) — jurnalda koʻrsatilmaydi. */
const TECHNICAL =
  /^(id|createdAt|updatedAt|expiresAt|createdBy|invitedBy|sha256|size|mime|purpose|url|via|view|from|base|mode|task|effect|success|closed|existed|restored|migration|canEdit|isOwner|accessCodeSet|expectedStudents|previousBecame|skippedCodes|telegramUser)$|Ids?$/;

/** T-568: `notice.guardian.attendance_late` → «Kechikdi: ota-ona»; qolgani — oʻzbekcha nomi. */
export function fieldLabel(field: string): string {
  const [head, who, type] = field.split('.');
  if (head !== 'notice')
    return (t.auditFields as Record<string, string>)[field] ?? t.auditOtherField;
  const n = t.staffNotices;
  if (!type) return n.weekly;
  const name = (n.types as Record<string, string>)[type] ?? type;
  const people = (n.audience as Record<string, string>)[who ?? ''] ?? '';
  return `${name.replace(', {day}', '')}: ${people.toLowerCase()}`;
}

/** Haftalik hisobot kuni raqam bilan saqlanadi — jurnalda kun nomi. */
const valueText = (field: string, v: unknown): string =>
  field === 'notice.weeklyReportDay' && typeof v === 'number'
    ? (t.staffNotices.days[v - 1] ?? String(v))
    : diffText(v);

/** MS-33 Audit (T-162): uch bo'lim — jurnal, shubhali, xodimlar. */
export function AuditScreen(p: {
  tab: AuditTab;
  onTab: (x: AuditTab) => void;
  children: ReactNode;
}) {
  return (
    <Screen title={c.title}>
      <Segmented<AuditTab>
        label={c.tabLabel}
        value={p.tab}
        options={TABS.map((value) => ({ value, label: c.tabs[value] }))}
        onChange={p.onTab}
      />
      {p.children}
    </Screen>
  );
}

export function AuditLogList(p: {
  items: readonly AuditLogItem[];
  filter: AuditFilter;
  hasMore: boolean;
  onFilter: (f: AuditFilter) => void;
  onMore: () => void;
  onOpen: (x: AuditLogItem) => void;
}) {
  return (
    <>
      <div role="group" aria-label={c.filter} className="flex gap-2 overflow-x-auto px-2 pb-1">
        {FILTERS.map((f) => (
          <button
            key={f}
            type="button"
            aria-pressed={p.filter === f}
            className={`min-h-11 shrink-0 rounded-full px-4 text-sm ${p.filter === f ? 'bg-primary/15 font-semibold text-primary' : 'bg-bg text-text'}`}
            onClick={() => p.onFilter(f)}
          >
            {c.filters[f]}
          </button>
        ))}
      </div>
      {p.items.length === 0 ? (
        <EmptyState title={c.empty} />
      ) : (
        <Section>
          {p.items.map((x) => (
            <ListItem
              key={x.id}
              title={actionLabel(x.action)}
              subtitle={`${x.userName} · ${when(x.timestamp)}`}
              chevron
              onClick={() => p.onOpen(x)}
            />
          ))}
        </Section>
      )}
      {p.hasMore && <InlineButton onClick={p.onMore}>{t.staffKit.more}</InlineButton>}
    </>
  );
}

export function SuspiciousList({ items }: { items: readonly SuspiciousActivityItem[] }) {
  if (items.length === 0) return <EmptyState title={c.suspiciousEmpty} />;
  return (
    <Section>
      {items.map((x) => (
        <ListItem
          key={x.id}
          title={x.title}
          subtitle={`${x.userName} · ${actionLabel(x.action)} · ${when(x.timestamp)}`}
          after={
            <StatusChip tone={x.riskLevel === 'high' ? 'danger' : 'warning'}>
              {c[x.riskLevel]}
            </StatusChip>
          }
        />
      ))}
    </Section>
  );
}

export function StaffActivityList(p: {
  items: readonly StaffActivityItem[];
  period: string;
  current: string;
  onPeriod: (step: -1 | 1) => void;
}) {
  return (
    <>
      <PeriodBar period={p.period} current={p.current} onStep={p.onPeriod} />
      <Section>
        {p.items.length === 0 && <EmptyRow text={c.empty} />}
        {p.items.map((x) => (
          <ListItem
            key={x.staffId}
            title={x.staffName}
            subtitle={`${c.payments.replace('{n}', String(x.paymentsCount))} · ${
              x.approvalsCount === 0
                ? c.noApprovals
                : c.approvals
                    .replace('{n}', String(x.approvalsCount))
                    .replace('{t}', x.avgResponseTimeFormatted)
            }`}
          />
        ))}
      </Section>
    </>
  );
}

/** Bitta yozuv: kim, qachon, nima o'zgardi (oldin → keyin). */
export function AuditItemView({ item: x }: { item: AuditLogItem }) {
  const changes = (x.diff ?? []).filter((d) => !TECHNICAL.test(d.field));
  return (
    <Screen title={actionLabel(x.action)}>
      <InfoSection
        items={[
          { label: c.who, value: x.userName },
          { label: c.when, value: when(x.timestamp) },
        ]}
      />
      <Section title={c.changes}>
        {changes.length === 0 && <EmptyRow text={c.noChanges} />}
        {changes.map((d) => (
          <ListItem
            key={d.field}
            title={
              <span className="break-words">
                <s className="text-text-muted">{valueText(d.field, d.before)}</s> →{' '}
                {valueText(d.field, d.after)}
              </span>
            }
            subtitle={fieldLabel(d.field)}
          />
        ))}
      </Section>
    </Screen>
  );
}

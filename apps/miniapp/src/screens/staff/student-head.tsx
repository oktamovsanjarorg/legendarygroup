import { formatPhone, miniappMessages as t } from '@lg/i18n';
import {
  ActionSheet,
  Avatar,
  type IconTone,
  ListItem,
  type QuickAction,
  QuickActions,
  Section,
  Segmented,
  StatusChip,
  ToneIcon,
} from '@lg/ui-tg';
import { CalendarCog, type LucideIcon, Pencil, Phone, QrCode, Wallet } from 'lucide-react';
import { useState } from 'react';

const c = t.studentHome;

export type StudentTab = keyof typeof c.tabs;

export interface CallContact {
  name: string;
  /** «Onasi». */
  relation: string;
  phone: string;
}

export interface StudentHeadProps {
  name: string;
  /** «LG-10002». */
  code: string;
  groups: readonly string[];
  archived?: boolean;
  /** T-523: oʻquvchi yoki ota-onasi botni bloklagan. */
  blocked?: boolean;
  /** Ota-onalar; telefoni yoʻq boʻlsa — oʻquvchining oʻzi. Bittadan koʻp boʻlsa kimga deb soʻraladi. */
  contacts: readonly CallContact[];
  onPay?: () => void;
  onInvite?: () => void;
  onEdit?: () => void;
  /** T-145: hisob hali boshlanmagan. */
  onSetup?: () => void;
  tab: StudentTab;
  /** Ruxsatga qarab boʻlaklar. */
  tabs: readonly StudentTab[];
  onTab: (tab: StudentTab) => void;
}

const action = (
  key: keyof typeof c.actions,
  icon: LucideIcon,
  tone: IconTone,
  run: Pick<QuickAction, 'href' | 'onClick'> | null,
): QuickAction[] => (run ? [{ key, label: c.actions[key], icon, tone, ...run }] : []);

const click = (onClick?: () => void) => (onClick ? { onClick } : null);

function CallSheet(p: { contacts: readonly CallContact[]; onClose: () => void }) {
  return (
    <ActionSheet
      open
      title={c.callWhom}
      cancelLabel={t.studentCard.cancel}
      actions={[]}
      onClose={p.onClose}
    >
      {p.contacts.map((x) => (
        <a
          key={x.phone}
          href={`tel:${x.phone}`}
          className="flex min-h-14 items-center gap-3 border-t border-border px-4 py-2 active:bg-surface"
        >
          <Avatar name={x.name} />
          <span className="flex min-w-0 flex-col">
            <span className="font-semibold break-words text-text">{x.name}</span>
            <span className="text-sm text-text-muted">
              {x.relation} · {formatPhone(x.phone)}
            </span>
          </span>
        </a>
      ))}
    </ActionSheet>
  );
}

function Who(p: StudentHeadProps) {
  return (
    <header className="flex flex-col items-center gap-0.5 px-1 text-center @xl:flex-row @xl:gap-4 @xl:text-left">
      <Avatar name={p.name} size="lg" />
      <div className="flex max-w-full min-w-0 flex-col items-center gap-0.5 @xl:items-start">
        <h1 className="mt-1.5 max-w-full text-2xl leading-tight font-bold break-words text-text">
          {p.name}
        </h1>
        <p className="max-w-full text-[15px] break-words text-text-muted">
          {p.groups.length > 0 ? p.groups.join(', ') : c.noGroup} · {p.code}
        </p>
        {p.archived && (
          <span className="mt-1.5">
            <StatusChip tone="warning">{t.studentCard.archived}</StatusChip>
          </span>
        )}
        {p.blocked && (
          <p role="status" className="mt-1 text-sm text-warning">
            🚫 {t.botBlocked.badge}
          </p>
        )}
      </div>
    </header>
  );
}

/** Oʻquvchi kartasining tepasi (T-552): kimligi, toʻrtta ish va boʻlaklar — uch boʻlakda bir xil. */
export function StudentHead(p: StudentHeadProps) {
  const [calling, setCalling] = useState(false);
  const [only] = p.contacts;
  const call =
    p.contacts.length > 1
      ? { onClick: () => setCalling(true) }
      : only
        ? { href: `tel:${only.phone}` }
        : null;
  return (
    <div className="flex flex-col gap-4 px-3.5 pt-3 desk:@container">
      <Who {...p} />
      <QuickActions
        oneRow
        fill
        items={[
          ...action('pay', Wallet, 'green', click(p.onPay)),
          ...action('call', Phone, 'blue', call),
          ...action('invite', QrCode, 'violet', click(p.onInvite)),
          ...action('edit', Pencil, 'amber', click(p.onEdit)),
        ]}
      />
      {p.onSetup && (
        <Section footer={t.staffSetup.openHint}>
          <ListItem
            before={<ToneIcon icon={CalendarCog} tone="amber" />}
            title={<span className="text-warning">{t.staffSetup.open}</span>}
            chevron
            onClick={p.onSetup}
          />
        </Section>
      )}
      {p.tabs.length > 1 && (
        <Segmented
          label={c.tabsLabel}
          value={p.tab}
          options={p.tabs.map((value) => ({ value, label: c.tabs[value] }))}
          onChange={p.onTab}
        />
      )}
      {calling && <CallSheet contacts={p.contacts} onClose={() => setCalling(false)} />}
    </div>
  );
}

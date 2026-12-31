import { STAFF_ROLES, type StaffDetail, type StaffRole } from '@lg/contracts';
import { formatDateTime, formatPhone, miniappMessages as t } from '@lg/i18n';
import {
  BottomSheet,
  ListItem,
  QuickActions,
  Section,
  StatusChip,
  Switch,
  ToneIcon,
} from '@lg/ui-tg';
import {
  HandCoins,
  Link2,
  Lock,
  MessageCircle,
  Pencil,
  Phone,
  School,
  ShieldCheck,
  Unlock,
} from 'lucide-react';
import { useState } from 'react';
import { BotInvite } from '../common/bot-invite.js';
import { Screen } from './form-kit.js';
import { ConfirmSheet } from './kit.js';
import { roleIcon } from './people.js';

const c = t.staffPeople;
const TONE = { active: 'success', invited: 'warning', blocked: 'danger' } as const;

export type PersonAction =
  | { kind: 'block' | 'unblock' | 'unlink' }
  | { kind: 'addRole'; role: StaffRole }
  | { kind: 'removeRole'; role: 'director' | StaffRole };

export interface TeachingGroup {
  id: string;
  name: string;
}

export interface PersonProps {
  person: StaffDetail;
  own: boolean;
  canPermissions: boolean;
  /** Asosiy ustoz boʻlgan guruhlar. */
  groups: readonly TeachingGroup[];
  /** Oylik sahifasi (ruxsati bor va xodim ustoz boʻlsa): tagidagi yozuv — oy nomi. */
  salary?: { hint: string; open: () => void } | undefined;
  busy: boolean;
  onAction: (a: PersonAction) => void;
  onEdit: () => void;
  onPermissions: () => void;
  onGroup: (id: string) => void;
  /** Telegramda yozish. */
  onMessage: () => void;
}

function confirmText(a: PersonAction, groups: readonly TeachingGroup[]): string {
  const text =
    a.kind === 'block'
      ? c.blockTitle
      : a.kind === 'removeRole'
        ? c.removeRoleTitle.replace('{role}', t.roles[a.role])
        : c.unlinkTitle;
  const teaches = a.kind === 'block' || (a.kind === 'removeRole' && a.role === 'teacher');
  return teaches && groups.length > 0
    ? `${text} ${c.teaching.replace('{list}', groups.map((g) => g.name).join(', '))}`
    : text;
}

const actionLabel = (a: PersonAction): string => {
  if (a.kind === 'removeRole') return c.removeRole.replace('{role}', t.roles[a.role]);
  return a.kind === 'block' ? c.block : c.unlink;
};

function Head(p: PersonProps) {
  const s = p.person;
  return (
    <QuickActions
      oneRow
      items={
        p.own
          ? [{ key: 'edit', label: c.edit, icon: Pencil, tone: 'amber', onClick: p.onEdit }]
          : [
              {
                key: 'call',
                label: c.call,
                icon: Phone,
                tone: 'green',
                href: `tel:${s.phone}`,
              },
              { key: 'chat', label: c.message, icon: MessageCircle, onClick: p.onMessage },
              { key: 'edit', label: c.edit, icon: Pencil, tone: 'amber', onClick: p.onEdit },
            ]
      }
    />
  );
}

/** Guruhlari va oyligi. */
function Work(p: PersonProps) {
  const [list, setList] = useState(false);
  const [only] = p.groups;
  if (p.groups.length === 0 && !p.salary) return null;
  return (
    <>
      <Section>
        {only && (
          <ListItem
            before={<ToneIcon icon={School} tone="indigo" />}
            title={c.groups}
            subtitle={`${c.groupCount.replace('{n}', String(p.groups.length))}: ${p.groups.map((g) => g.name).join(', ')}`}
            chevron
            onClick={() => (p.groups.length === 1 ? p.onGroup(only.id) : setList(true))}
          />
        )}
        {p.salary && (
          <ListItem
            before={<ToneIcon icon={HandCoins} tone="violet" />}
            title={c.salary}
            subtitle={p.salary.hint}
            chevron
            onClick={p.salary.open}
          />
        )}
      </Section>
      {list && (
        <BottomSheet cards label={c.groups} onClose={() => setList(false)}>
          <Section>
            {p.groups.map((g) => (
              <ListItem key={g.id} title={g.name} chevron onClick={() => p.onGroup(g.id)} />
            ))}
          </Section>
        </BottomSheet>
      )}
    </>
  );
}

/** Vazifa almashtirgichlari: oʻchirish — tasdiq bilan. */
function Duties(p: PersonProps & { ask: (a: PersonAction) => void }) {
  const s = p.person;
  const director = s.roles.includes('director') ? (['director'] as const) : [];
  const roles = [...director, ...[...STAFF_ROLES].reverse()];
  const toggle = (role: (typeof roles)[number], on: boolean) => {
    if (!on) p.ask({ kind: 'removeRole', role });
    else if (role !== 'director') p.onAction({ kind: 'addRole', role });
  };
  return (
    <Section title={c.duty}>
      {roles.map((role) => {
        const on = s.roles.includes(role);
        const locked = (p.own && role === 'director') || (!on && s.status === 'blocked');
        return (
          <ListItem
            key={role}
            before={
              role === 'director' ? <ToneIcon icon={ShieldCheck} tone="teal" /> : roleIcon(role)
            }
            title={t.roles[role]}
            after={
              <Switch
                on={on}
                label={t.roles[role]}
                disabled={p.busy || locked}
                onChange={(next) => toggle(role, next)}
              />
            }
          />
        );
      })}
      {p.canPermissions && !p.own && (
        <ListItem
          before={<ToneIcon icon={ShieldCheck} tone="teal" />}
          title={c.permissionsOpen}
          chevron
          onClick={p.onPermissions}
        />
      )}
    </Section>
  );
}

/** Telegramdan uzish va kirishni toʻxtatish. */
function Access(p: PersonProps & { ask: (a: PersonAction) => void }) {
  const s = p.person;
  const blocked = s.status === 'blocked';
  if (!s.telegramLinked && p.own) return null;
  const last = s.lastLoginAt
    ? c.lastLogin.replace('{date}', formatDateTime(new Date(s.lastLoginAt)))
    : undefined;
  return (
    <Section footer={last}>
      {s.telegramLinked && (
        <ListItem
          before={<ToneIcon icon={Link2} tone="slate" />}
          title={c.unlink}
          subtitle={c.unlinkHint}
          chevron
          disabled={p.busy}
          onClick={() => p.ask({ kind: 'unlink' })}
        />
      )}
      {!p.own && (
        <ListItem
          before={<ToneIcon icon={blocked ? Unlock : Lock} tone={blocked ? 'green' : 'red'} />}
          title={blocked ? c.unblock : <span className="text-danger">{c.block}</span>}
          subtitle={blocked ? undefined : c.blockHint}
          chevron
          disabled={p.busy}
          onClick={() => (blocked ? p.onAction({ kind: 'unblock' }) : p.ask({ kind: 'block' }))}
        />
      )}
    </Section>
  );
}

/** MS-31a Xodim kartochkasi: aloqa, ishi, vazifasi, kirishi. */
export function PersonView(p: PersonProps) {
  const s = p.person;
  const [ask, setAsk] = useState<PersonAction | null>(null);
  const roles = s.roles.map((r) => t.roles[r]).join(', ');
  return (
    <Screen
      title={s.fullName}
      subtitle={`${roles} · ${formatPhone(s.phone)}`}
      action={<StatusChip tone={TONE[s.status]}>{c.status[s.status]}</StatusChip>}
    >
      <Head {...p} />
      {s.botUrl && s.status !== 'blocked' && (
        <>
          <p className="px-1 text-sm text-text-muted">
            {c.howTitle}: {c.how}
          </p>
          <BotInvite url={s.botUrl} name={s.fullName} kind="staff" />
        </>
      )}
      <Work {...p} />
      <Duties {...p} ask={setAsk} />
      <Access {...p} ask={setAsk} />
      {ask && (
        <ConfirmSheet
          open
          danger
          title={confirmText(ask, p.groups)}
          action={actionLabel(ask)}
          onClose={() => setAsk(null)}
          onConfirm={() => p.onAction(ask)}
        />
      )}
    </Screen>
  );
}

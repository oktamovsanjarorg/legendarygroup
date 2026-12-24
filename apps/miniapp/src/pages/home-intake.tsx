import { miniappMessages as t } from '@lg/i18n';
import { ListItem, Section, ToneIcon } from '@lg/ui-tg';
import { useNavigate } from '@tanstack/react-router';
import { useBotBlocked } from '../data/staff-bot-blocked.js';
import { useJoinRequests } from '../data/staff-joins.js';
import { useLeads } from '../data/staff-leads.js';
import { useLinkRequests } from '../data/staff-links.js';
import type { StaffMenuKey } from '../data/staff-menu.js';
import { useGuardianCoverage } from '../data/staff-parentless.js';
import { STAFF_ICONS, toneOf } from '../screens/staff/menu-icons.js';
import { useMe } from '../session/session.js';

const s = t.staffMore.items;

interface IntakeRow {
  icon: StaffMenuKey;
  label: string;
  n: number;
  /** Son yorligʻi; `null` — son sarlavhaning oʻzida. */
  fmt: string | null;
  to: string;
}

/** Ishi bor qatorlar: soni 0 (yoki hali kelmagan) boʻlsa — qator yoʻq (T-530). */
function useIntakeRows(students: boolean, leads: boolean): IntakeRow[] {
  const joins = useJoinRequests(students).data?.length ?? 0;
  const newLeads = useLeads('new', '', leads).data?.length ?? 0;
  const links = useLinkRequests(students).data?.length ?? 0;
  // F-01 (Q-9 a): ota-onasi botda yoʻq oʻquvchilar — QR varaq va taklif shu yerdan.
  const parentless = useGuardianCoverage(students).data?.withoutParent ?? 0;
  // T-523: botni bloklagan ota-onalar.
  const blocked = (useBotBlocked(students).data?.items ?? []).filter(
    (x) => x.kind === 'guardian',
  ).length;
  const isNew = t.todo.intakeNew;
  const rows: IntakeRow[] = [
    {
      icon: 'joinRequests',
      label: s.joinRequests,
      n: joins,
      fmt: isNew,
      to: '/staff/join-requests',
    },
    { icon: 'leads', label: s.leads, n: newLeads, fmt: isNew, to: '/staff/leads' },
    {
      icon: 'linkRequests',
      label: s.linkRequests,
      n: links,
      fmt: isNew,
      to: '/staff/link-requests',
    },
    {
      icon: 'linkRequests',
      label: t.parentless.title,
      n: parentless,
      fmt: t.parentless.group,
      to: '/staff/parentless',
    },
    {
      icon: 'botBlocked',
      label: t.botBlocked.card.replace('{n}', String(blocked)),
      n: blocked,
      fmt: null,
      to: '/staff/bot-blocked',
    },
  ];
  return rows.filter((r) => r.n > 0);
}

/**
 * «Bugun»dagi «Qabul» bloki (Sanjar, 2026-12-15): kutilayotgan soʻrovlar soni; bosilsa — toʻliq
 * roʻyxat. Ish boʻlmasa blok ham yoʻq (T-530) — boʻlimlar menyuda turadi.
 */
export function HomeIntake() {
  const navigate = useNavigate();
  const can = useMe().permissions;
  const rows = useIntakeRows(can.includes('student.manage'), can.includes('lead.manage'));
  if (rows.length === 0) return null;
  return (
    <Section title={t.staffMore.sections.admission}>
      {rows.map((r) => (
        <ListItem
          key={r.to}
          before={<ToneIcon icon={STAFF_ICONS[r.icon]} tone={toneOf(r.icon)} />}
          title={r.label}
          after={
            r.fmt && (
              <span className="rounded-full bg-danger-bg px-2 py-0.5 text-sm font-semibold text-danger tabular-nums">
                {r.fmt.replace('{n}', String(r.n))}
              </span>
            )
          }
          chevron
          onClick={() => void navigate({ to: r.to })}
        />
      ))}
    </Section>
  );
}

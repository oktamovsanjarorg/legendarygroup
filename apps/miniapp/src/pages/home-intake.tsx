import { miniappMessages as t } from '@lg/i18n';
import { CountTile, type IconTone, SectionTitle } from '@lg/ui-tg';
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

interface IntakeTile {
  icon: StaffMenuKey;
  tone?: IconTone;
  label: string;
  n: number;
  to: string;
}

/** Birinchi qator — javob kutayotgan soʻrovlar, ikkinchisi — tartibga solish kerak boʻlganlar. */
function useIntakeTiles(students: boolean, leads: boolean): IntakeTile[][] {
  const joins = useJoinRequests(students).data?.length ?? 0;
  const newLeads = useLeads('new', '', leads).data?.length ?? 0;
  const links = useLinkRequests(students).data?.length ?? 0;
  // F-01 (Q-9 a): ota-onasi botda yoʻq oʻquvchilar — QR varaq va taklif shu yerdan.
  const parentless = useGuardianCoverage(students).data?.withoutParent ?? 0;
  // T-523: botni bloklagan ota-onalar.
  const blocked = (useBotBlocked(students).data?.items ?? []).filter(
    (x) => x.kind === 'guardian',
  ).length;
  const rows: IntakeTile[][] = [
    [
      { icon: 'joinRequests', label: s.joinRequests, n: joins, to: '/staff/join-requests' },
      { icon: 'leads', label: t.todo.leads, n: newLeads, to: '/staff/leads' },
      { icon: 'linkRequests', label: t.todo.links, n: links, to: '/staff/link-requests' },
    ],
    [
      { icon: 'parentless', label: t.parentless.title, n: parentless, to: '/staff/parentless' },
      {
        icon: 'botBlocked',
        tone: 'slate',
        label: t.todo.blocked,
        n: blocked,
        to: '/staff/bot-blocked',
      },
    ],
  ];
  return rows.map((r) => r.filter((x) => x.n > 0)).filter((r) => r.length > 0);
}

/**
 * «Bugun»dagi «Qabul» kataklari (Sanjar, 2026-12-15): kutilayotgan soʻrovlar soni; bosilsa —
 * toʻliq roʻyxat. Ish boʻlmasa blok ham yoʻq (T-530) — boʻlimlar menyuda turadi.
 */
export function HomeIntake() {
  const navigate = useNavigate();
  const can = useMe().permissions;
  const rows = useIntakeTiles(can.includes('student.manage'), can.includes('lead.manage'));
  if (rows.length === 0) return null;
  return (
    <section className="flex flex-col gap-2">
      <SectionTitle>{t.staffMore.sections.admission}</SectionTitle>
      {rows.map((row) => (
        <div key={row[0]?.to} className="grid auto-cols-fr grid-flow-col gap-2">
          {row.map((x) => (
            <CountTile
              key={x.to}
              icon={STAFF_ICONS[x.icon]}
              tone={x.tone ?? toneOf(x.icon)}
              count={x.n}
              label={x.label}
              onClick={() => void navigate({ to: x.to })}
            />
          ))}
        </div>
      ))}
    </section>
  );
}

import { miniappMessages as t } from '@lg/i18n';
import { ListItem, Section, ToneIcon } from '@lg/ui-tg';
import { useNavigate } from '@tanstack/react-router';
import { useJoinRequests } from '../data/staff-joins.js';
import { useLeads } from '../data/staff-leads.js';
import { useLinkRequests } from '../data/staff-links.js';
import { useBotBlocked } from '../data/staff-bot-blocked.js';
import { useGuardianCoverage } from '../data/staff-parentless.js';
import { STAFF_ICONS, toneOf } from '../screens/staff/menu-icons.js';
import { useMe } from '../session/session.js';

const s = t.staffMore.items;

function Count({ n, fmt }: { n: number | undefined; fmt: string }) {
  if (!n) return null;
  return (
    <span className="rounded-full bg-danger-bg px-2 py-0.5 text-sm font-semibold text-danger tabular-nums">
      {fmt.replace('{n}', String(n))}
    </span>
  );
}

function Row(p: {
  k: 'leads' | 'linkRequests' | 'newStudent' | 'botBlocked';
  label?: string;
  fmt?: string;
  n: number | undefined;
  to: string;
}) {
  const navigate = useNavigate();
  return (
    <ListItem
      before={<ToneIcon icon={STAFF_ICONS[p.k]} tone={toneOf(p.k)} />}
      title={p.label ?? s[p.k]}
      after={<Count n={p.n} fmt={p.fmt ?? t.todo.intakeNew} />}
      chevron
      onClick={() => void navigate({ to: p.to })}
    />
  );
}

const Leads = () => <Row k="leads" n={useLeads('new', '').data?.length} to="/staff/leads" />;
// T-229: botga havolasiz kelganlar — ustoz/admin qarori kutilmoqda.
const Joins = () => (
  <Row
    k="newStudent"
    label={t.joinReq.title}
    n={useJoinRequests().data?.length}
    to="/staff/join-requests"
  />
);
const Links = () => (
  <Row k="linkRequests" n={useLinkRequests().data?.length} to="/staff/link-requests" />
);

// F-01 (Q-9 a): ota-onasi botda yoʻq oʻquvchilar soni — QR varaq va taklif shu yerdan.
const Parentless = () => (
  <Row
    k="linkRequests"
    label={t.parentless.title}
    fmt={t.parentless.group}
    n={useGuardianCoverage().data?.withoutParent}
    to="/staff/parentless"
  />
);

// T-523: botni bloklagan ota-onalar — faqat bo'lsa ko'rinadi.
function Blocked() {
  const n = (useBotBlocked().data?.items ?? []).filter((x) => x.kind === 'guardian').length;
  if (n === 0) return null;
  return (
    <Row
      k="botBlocked"
      label={t.botBlocked.card.replace('{n}', String(n))}
      n={undefined}
      to="/staff/bot-blocked"
    />
  );
}

/**
 * «Bugun»dagi «Qabul» bloki (Sanjar, 2026-12-15): yon panelda alohida boʻlim oʻrniga — yangi
 * lidlar va kutilayotgan bogʻlanish soʻrovlari soni; bosilsa — toʻliq roʻyxat.
 */
export function HomeIntake() {
  const can = useMe().permissions;
  const leads = can.includes('lead.manage');
  const links = can.includes('student.manage');
  if (!leads && !links) return null;
  return (
    <Section title={t.staffMore.sections.admission}>
      {links && <Joins />}
      {leads && <Leads />}
      {links && <Links />}
      {links && <Parentless />}
      {links && <Blocked />}
    </Section>
  );
}

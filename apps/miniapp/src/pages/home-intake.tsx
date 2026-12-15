import { miniappMessages as t } from '@lg/i18n';
import { ListItem, Section, ToneIcon } from '@lg/ui-tg';
import { useNavigate } from '@tanstack/react-router';
import { useLeads } from '../data/staff-leads.js';
import { useLinkRequests } from '../data/staff-links.js';
import { STAFF_ICONS, toneOf } from '../screens/staff/menu-icons.js';
import { useMe } from '../session/session.js';

const s = t.staffMore.items;

function Count({ n }: { n: number | undefined }) {
  if (!n) return null;
  return (
    <span className="rounded-full bg-danger-bg px-2 py-0.5 text-sm font-semibold text-danger tabular-nums">
      {t.todo.intakeNew.replace('{n}', String(n))}
    </span>
  );
}

function Row(p: { k: 'leads' | 'linkRequests'; n: number | undefined; to: string }) {
  const navigate = useNavigate();
  return (
    <ListItem
      before={<ToneIcon icon={STAFF_ICONS[p.k]} tone={toneOf(p.k)} />}
      title={s[p.k]}
      after={<Count n={p.n} />}
      chevron
      onClick={() => void navigate({ to: p.to })}
    />
  );
}

const Leads = () => <Row k="leads" n={useLeads('new', '').data?.length} to="/staff/leads" />;
const Links = () => (
  <Row k="linkRequests" n={useLinkRequests().data?.length} to="/staff/link-requests" />
);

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
      {leads && <Leads />}
      {links && <Links />}
    </Section>
  );
}

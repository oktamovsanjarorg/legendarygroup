import { LEAD_STATUS_FLOW, LEAD_STATUSES, type LeadDto, type LeadStatus } from '@lg/contracts';
import { formatDate, formatPhone, formatYmd, miniappMessages as t } from '@lg/i18n';
import {
  EmptyState,
  ListItem,
  PillChoice,
  QuickActions,
  SearchField,
  Section,
  ToneIcon,
  useMainButton,
} from '@lg/ui-tg';
import { CalendarDays, CalendarPlus, Pencil, Phone, RotateCcw, UserSearch, X } from 'lucide-react';
import { agoText } from '../../data/day-text.js';
import { useDeskList } from '../../desk/pane.js';
import { CallDot } from './call.js';
import { LeadsDesk } from './leads-desk.js';
import { InfoSection, NewButton, Screen } from './form-kit.js';
import { PersonRow } from './person-row.js';
import { RadioRows } from './pick-kit.js';

const c = t.leads;

export interface LeadsViewProps {
  items: readonly LeadDto[];
  status: LeadStatus;
  /** Bosqichlar soni (qidiruv bilan); yuklanmagan boʻlsa — sonsiz. */
  counts?: Readonly<Partial<Record<LeadStatus, number>>> | undefined;
  query: string;
  summary: string | null;
  today: string;
  onStatus: (s: LeadStatus) => void;
  onQuery: (q: string) => void;
  onOpen: (l: LeadDto) => void;
  onAdd: () => void;
}

const subtitle = (l: LeadDto, today: string) =>
  [
    l.course?.name,
    l.trial ? `${formatYmd(l.trial.date)} ${l.trial.startTime}` : agoText(l.statusChangedAt, today),
  ]
    .filter(Boolean)
    .join(' · ');

/** Shundan qisqa roʻyxatda qidiruv kerak emas. */
const SEARCH_FROM = 6;

/** «Qiziqqanlar» (MS-09, T-133): bosqich → roʻyxat, qoʻngʻiroq qatorning oʻzida. */
export function LeadsView(p: LeadsViewProps) {
  return useDeskList() ? <LeadsDesk {...p} /> : <LeadsList {...p} />;
}

function LeadsList(p: LeadsViewProps) {
  return (
    <Screen
      title={c.title}
      subtitle={p.summary}
      action={<NewButton label={c.add} text={c.newShort} onClick={p.onAdd} />}
      narrow
    >
      <PillChoice<LeadStatus>
        label={c.filterLabel}
        value={p.status}
        options={LEAD_STATUSES.map((value) => ({
          value,
          label: p.counts?.[value] ? `${c.tabs[value]} ${p.counts[value]}` : c.tabs[value],
        }))}
        onChange={(v) => v !== null && p.onStatus(v)}
      />
      {(p.query !== '' || p.items.length >= SEARCH_FROM) && (
        <SearchField
          clearLabel={c.clear}
          value={p.query}
          onChange={p.onQuery}
          placeholder={c.search}
        />
      )}
      {p.items.length === 0 ? (
        <EmptyState title={c.empty} hint={c.emptyHint} />
      ) : (
        <Section>
          {p.items.map((l) => (
            <PersonRow
              key={l.id}
              name={l.fullName}
              subtitle={subtitle(l, p.today)}
              end={<CallDot phone={l.phone} name={l.fullName} />}
              onOpen={() => p.onOpen(l)}
            />
          ))}
        </Section>
      )}
    </Screen>
  );
}

type Step = 'new' | 'contacted' | 'trial';
const STEPS: readonly Step[] = ['new', 'contacted', 'trial'];
const STEP_LOOK = {
  new: { icon: UserSearch, tone: 'rose' },
  contacted: { icon: Phone, tone: 'green' },
  trial: { icon: CalendarDays, tone: 'violet' },
} as const;

export interface LeadViewProps {
  lead: LeadDto;
  today: string;
  busy: boolean;
  onStatus: (s: Step) => void;
  onLost: () => void;
  onTrial: () => void;
  onConvert: () => void;
  onEdit: () => void;
  onStudent: (id: string) => void;
}

/** Bosqich bitta bosishda almashadi; faqat oqim ruxsat berganlari koʻrinadi (Q-87). */
function Steps({ p }: { p: LeadViewProps }) {
  const now = p.lead.status;
  const next: readonly LeadStatus[] = LEAD_STATUS_FLOW[now];
  return (
    <RadioRows<Step>
      title={c.where}
      label={c.where}
      value={now as Step}
      options={STEPS.filter((s) => s === now || next.includes(s)).map((s) => ({
        value: s,
        title: c.stages[s],
        hint: s === now ? agoText(p.lead.statusChangedAt, p.today) : undefined,
        before: <ToneIcon {...STEP_LOOK[s]} />,
      }))}
      onChange={(s) => s !== now && !p.busy && p.onStatus(s)}
    />
  );
}

function Actions({ p, open }: { p: LeadViewProps; open: boolean }) {
  const { lead: l } = p;
  return (
    <QuickActions
      fill
      items={[
        { key: 'call', label: c.call, icon: Phone, tone: 'green', href: `tel:${l.phone}` },
        ...(open
          ? [
              {
                key: 'edit',
                label: c.edit,
                icon: Pencil,
                tone: 'amber' as const,
                onClick: p.onEdit,
              },
              { key: 'lost', label: c.to.lost, icon: X, tone: 'red' as const, onClick: p.onLost },
            ]
          : []),
      ]}
    />
  );
}

const about = (l: LeadDto, today: string) =>
  [l.course?.name, l.source && c.sources[l.source], agoText(l.createdAt, today)]
    .filter(Boolean)
    .join(' · ');

/** Qiziqqan kartochkasi: qoʻngʻiroq, bosqich; pastda — oʻquvchiga aylantirish. */
export function LeadView(p: LeadViewProps) {
  const { lead: l } = p;
  const open = l.status !== 'won' && l.status !== 'lost';
  const { studentId } = l;
  useMainButton({
    text: open ? c.convert : c.student,
    visible: open || studentId !== null,
    onClick: () => (open ? p.onConvert() : studentId && p.onStudent(studentId)),
  });
  return (
    <Screen title={l.fullName} subtitle={about(l, p.today)} narrow>
      <p className="-mt-2 px-1 text-base text-text tabular-nums">{formatPhone(l.phone)}</p>
      <Actions p={p} open={open} />
      <InfoSection
        items={[
          open ? null : { label: c.where, value: c.stages[l.status] },
          {
            label: c.trialAt,
            value:
              l.trial && `${formatYmd(l.trial.date)} ${l.trial.startTime} · ${l.trial.group.name}`,
          },
          { label: c.lostReason, value: l.lostReason },
          { label: c.notes, value: l.notes },
          { label: c.assigned, value: l.assignedTo?.name },
          { label: c.created, value: formatDate(new Date(l.createdAt)) },
        ]}
      />
      {open && <Steps p={p} />}
      {(open || l.status === 'lost') && (
        <Section>
          {open ? (
            <ListItem
              before={<ToneIcon icon={CalendarPlus} tone="blue" />}
              title={c.trial}
              subtitle={c.trialPick}
              chevron
              onClick={p.onTrial}
            />
          ) : (
            <ListItem
              before={<ToneIcon icon={RotateCcw} tone="blue" />}
              title={c.to.new}
              chevron
              disabled={p.busy}
              onClick={() => p.onStatus('new')}
            />
          )}
        </Section>
      )}
    </Screen>
  );
}

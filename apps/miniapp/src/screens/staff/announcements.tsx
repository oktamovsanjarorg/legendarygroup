import type { AnnouncementItem, AnnouncementRecipientItem, AnnouncementStats } from '@lg/contracts';
import { capitalize, formatTime, miniappMessages as t, spacePhones } from '@lg/i18n';
import {
  Avatar,
  EmptyState,
  HeroCard,
  ListItem,
  Section,
  ToneIcon,
  useMainButton,
} from '@lg/ui-tg';
import { CheckCheck, Clock, Megaphone } from 'lucide-react';
import { useState } from 'react';
import { agoText } from '../../data/day-text.js';
import { useDeskList } from '../../desk/pane.js';
import { AnnouncementsDesk } from './announcements-desk.js';
import { CallDot } from './call.js';
import { NewButton, Screen } from './form-kit.js';
import { PersonRow } from './person-row.js';

export { AnnFormView, type AnnFormViewProps } from './announcement-form.js';

const c = t.staffAnn;

/** «Bugun, 11:20» yoki «8-yanvar, 10:00». */
const when = (iso: string, today: string) =>
  `${capitalize(agoText(iso, today))}, ${formatTime(new Date(iso))}`;

const pending = (x: AnnouncementItem) => x.status === 'scheduled' || x.status === 'processing';

function note(x: AnnouncementItem, today: string): string {
  if (x.status === 'scheduled')
    return c.goesAt.replace('{at}', when(x.scheduledAt ?? x.createdAt, today));
  if (x.status === 'processing') return c.processing;
  const state = x.status === 'cancelled' ? c.cancelled : x.deliverAt ? c.morning : null;
  return `${when(x.createdAt, today)} · ${state ?? c.to[x.targetType]}`;
}

function Rows(p: {
  title: string;
  items: readonly AnnouncementItem[];
  today: string;
  onOpen: (x: AnnouncementItem) => void;
}) {
  if (p.items.length === 0) return null;
  return (
    <Section title={p.title}>
      {p.items.map((x) => (
        <ListItem
          key={x.id}
          before={
            <ToneIcon
              icon={pending(x) ? Clock : Megaphone}
              tone={pending(x) ? 'amber' : x.status === 'cancelled' ? 'slate' : 'blue'}
            />
          }
          title={x.title}
          subtitle={note(x, p.today)}
          count={x.status === 'completed' ? `${x.sentCount}/${x.totalRecipients}` : undefined}
          chevron={x.status !== 'completed'}
          onClick={() => p.onOpen(x)}
        />
      ))}
    </Section>
  );
}

interface ListProps {
  items: readonly AnnouncementItem[];
  today: string;
  onOpen: (x: AnnouncementItem) => void;
  onAdd: () => void;
}

/** «Eʼlonlar» (MS-15, T-139): kutilayotgani va yuborilgani alohida. */
export function AnnouncementsView(p: ListProps) {
  const desk = useDeskList();
  if (desk) return <AnnouncementsDesk {...p} pending={pending} note={(x) => note(x, p.today)} />;
  return (
    <Screen
      title={c.title}
      action={<NewButton label={c.add} text={c.newShort} onClick={p.onAdd} />}
      narrow
    >
      {p.items.length === 0 && <EmptyState title={c.empty} hint={c.emptyHint} />}
      <Rows title={c.waiting} items={p.items.filter(pending)} today={p.today} onOpen={p.onOpen} />
      <Rows
        title={c.sent}
        items={p.items.filter((x) => !pending(x))}
        today={p.today}
        onOpen={p.onOpen}
      />
    </Screen>
  );
}

function People(p: { title: string; people: readonly AnnouncementRecipientItem[] }) {
  return (
    <Section title={p.title}>
      {p.people.map((r) => (
        <PersonRow
          key={r.id}
          name={r.recipientName}
          subtitle={c.status[r.status]}
          tone={r.status === 'sent' ? 'muted' : 'warning'}
          end={
            r.recipientPhone && r.status !== 'sent' ? (
              <CallDot phone={r.recipientPhone} name={r.recipientName} />
            ) : undefined
          }
        />
      ))}
    </Section>
  );
}

/** Yetganlar — bitta qator; bosilsa ochiladi. */
function Reached({ people }: { people: readonly AnnouncementRecipientItem[] }) {
  const [open, setOpen] = useState(false);
  if (people.length === 0) return null;
  return (
    <Section>
      <ListItem
        before={<ToneIcon icon={CheckCheck} tone="green" />}
        title={c.reached}
        subtitle={c.people.replace('{n}', String(people.length))}
        chevron
        onClick={() => setOpen(!open)}
      />
      {open &&
        people.map((r) => (
          <ListItem key={r.id} before={<Avatar name={r.recipientName} />} title={r.recipientName} />
        ))}
    </Section>
  );
}

function Delivery({ stats }: { stats: AnnouncementStats }) {
  const missed = stats.recipients.filter((r) => r.status === 'failed' || r.status === 'blocked');
  const queued = stats.recipients.filter((r) => r.status === 'queued');
  return (
    <>
      <HeroCard
        cells={[
          { key: 'ok', value: `${stats.sentCount}/${stats.totalRecipients}`, label: c.okLabel },
          {
            key: 'no',
            value: String(stats.failedCount + stats.blockedCount),
            label: c.noLabel,
          },
        ]}
      />
      {missed.length > 0 && <People title={c.missed} people={missed} />}
      {queued.length > 0 && <People title={c.reportQueued} people={queued} />}
      <Reached people={stats.recipients.filter((r) => r.status === 'sent')} />
    </>
  );
}

/** Bitta eʼlon: necha kishiga yetdi, yetmaganlarga qoʻngʻiroq, matni. */
export function AnnouncementView({
  stats,
  item,
  today,
  onCancel,
}: {
  stats: AnnouncementStats;
  /** Roʻyxatdagi yozuvi: matni va kimga yuborilgani (topilmasa — faqat hisobot). */
  item?: AnnouncementItem | undefined;
  today: string;
  /** Rejalashtirilgan, hali ketmagan eʼlonni bekor qilish. */
  onCancel?: () => void;
}) {
  const scheduled = stats.status === 'scheduled';
  useMainButton({
    text: c.cancelScheduled,
    visible: scheduled && !!onCancel,
    onClick: onCancel ?? (() => undefined),
  });
  const subtitle = scheduled
    ? c.goesAt.replace('{at}', when(stats.scheduledAt ?? '', today))
    : stats.status === 'cancelled'
      ? c.cancelled
      : item && note(item, today);
  return (
    <Screen title={stats.title} subtitle={subtitle} narrow>
      {/* Bekor qilingan eʼlon hech kimga ketmagan — hisobot chalgʻitadi. */}
      {!scheduled && stats.status !== 'cancelled' && <Delivery stats={stats} />}
      {item && (
        <p className="rounded-[18px] bg-bg px-3.5 py-3 text-base break-words whitespace-pre-wrap text-text">
          {spacePhones(item.body)}
        </p>
      )}
    </Screen>
  );
}

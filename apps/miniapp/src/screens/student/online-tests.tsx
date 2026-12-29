import type { MyOnlineTestItem } from '@lg/contracts';
import { formatDateTime, miniappMessages as t } from '@lg/i18n';
import { type ChipTone, EmptyState, ListItem, Section, StatusChip } from '@lg/ui-tg';
import { actionOf } from '../../data/attempt-map.js';

const m = t.onlineTest;

function chip(i: MyOnlineTestItem): { tone: ChipTone; text: string } {
  const a = i.attempt;
  if (a && a.status !== 'started') return { tone: 'success', text: m.submitted };
  if (a)
    return i.state === 'open'
      ? { tone: 'warning', text: m.inProgress }
      : { tone: 'muted', text: m.submitted };
  if (i.state === 'open') return { tone: 'info', text: m.open };
  if (i.state === 'scheduled') return { tone: 'muted', text: m.scheduled };
  return { tone: 'danger', text: m.missed };
}

function subtitle(i: MyOnlineTestItem): string {
  const when =
    i.state === 'scheduled'
      ? m.opensAt.replace('{time}', formatDateTime(new Date(i.opensAt)))
      : i.closesAt && i.state === 'open'
        ? m.closesAt.replace('{time}', formatDateTime(new Date(i.closesAt)))
        : null;
  const parts = [
    m.questions.replace('{n}', String(i.questionCount)),
    i.timeLimitMin ? m.minutes.replace('{n}', String(i.timeLimitMin)) : null,
    when,
  ];
  return parts.filter(Boolean).join(' · ');
}

function Item({ i, onOpen }: { i: MyOnlineTestItem; onOpen: (i: MyOnlineTestItem) => void }) {
  const c = chip(i);
  const score = i.attempt?.score;
  const action = actionOf(i);
  return (
    <ListItem
      title={i.title}
      subtitle={subtitle(i)}
      meta={<StatusChip tone={c.tone}>{c.text}</StatusChip>}
      after={
        score ? (
          <span className="font-semibold text-text tabular-nums">{score.percent}%</span>
        ) : action === 'start' || action === 'continue' ? (
          <span className="font-semibold text-link">
            {action === 'start' ? m.start : m.continue}
          </span>
        ) : undefined
      }
      chevron={action !== 'none'}
      onClick={action === 'none' ? undefined : () => onOpen(i)}
    />
  );
}

/** M-STU-06 Onlayn testlar: ochiqlari tepada, keyin rejalashtirilgan va yopilganlar (FR-TST-3). */
export function OnlineTestsView({
  items,
  onOpen,
}: {
  items: readonly MyOnlineTestItem[];
  onOpen: (i: MyOnlineTestItem) => void;
}) {
  return (
    <main className="flex flex-col gap-4 px-3.5 pt-3 pb-6">
      <h1 className="px-1 text-2xl font-bold text-text">{m.listTitle}</h1>
      {items.length === 0 ? (
        <EmptyState title={m.empty} hint={m.emptyHint} />
      ) : (
        <Section>
          {items.map((i) => (
            <Item key={i.testId} i={i} onOpen={onOpen} />
          ))}
        </Section>
      )}
    </main>
  );
}

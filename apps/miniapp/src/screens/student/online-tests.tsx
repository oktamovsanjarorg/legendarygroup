import type { MyOnlineTestItem } from '@lg/contracts';
import { miniappMessages as t } from '@lg/i18n';
import {
  EmptyState,
  FilterBar,
  ListItem,
  NowCard,
  Pills,
  RowAction,
  Section,
  StatusChip,
  ToneIcon,
} from '@lg/ui-tg';
import { ClipboardCheck } from 'lucide-react';
import { useState } from 'react';
import { actionOf } from '../../data/attempt-map.js';
import { pctText, testBar } from '../../data/results-format.js';
import { type DoneTest, type StudentTests } from '../../data/student-tests.js';
import { deadlineOf } from '../../data/student-today-tests.js';
import { dayText, untilText, whenText } from '../../data/test-when.js';
import { DeskColumns } from '../common/desk-columns.js';
import { correctText } from './today-tests.js';

const m = t.onlineTest;
const h = t.testsHub;

type Open = (i: MyOnlineTestItem) => void;

const factsOf = (i: MyOnlineTestItem) =>
  [
    m.questions.replace('{n}', String(i.questionCount)),
    i.timeLimitMin && m.minutes.replace('{n}', String(i.timeLimitMin)),
  ]
    .filter(Boolean)
    .join(' · ');

/** Ochiq testning holati: hali boshlanmagan, boshlangan yoki topshirilgan. */
function openFacts(i: MyOnlineTestItem, nowMs: number) {
  const action = actionOf(i);
  const deadline = action === 'continue' ? deadlineOf(i) : i.closesAt;
  const until = deadline ? untilText(deadline, nowMs) : undefined;
  if (action === 'result')
    return {
      label: m.youSubmitted,
      when: until && m.stillOpen.replace('{until}', until),
      subtitle: i.attempt?.score ? correctText(i) : factsOf(i),
      action: m.seeResult,
    };
  return {
    label: action === 'continue' ? m.inProgress : m.openTest,
    when: until,
    subtitle: factsOf(i),
    action: action === 'continue' ? m.continue : m.start,
  };
}

/** Ochiq testlar: birinchisi koʻk kartada, qolgani roʻyxatda. */
function OpenTests(p: { items: readonly MyOnlineTestItem[]; nowMs: number; onOpen: Open }) {
  const [first, ...others] = p.items;
  if (!first) return null;
  return (
    <>
      <NowCard {...openFacts(first, p.nowMs)} title={first.title} onClick={() => p.onOpen(first)} />
      {others.length > 0 && (
        <Section title={h.otherOpen}>
          {others.map((i) => {
            const f = openFacts(i, p.nowMs);
            return (
              <ListItem
                key={i.testId}
                before={<ToneIcon icon={ClipboardCheck} tone="violet" />}
                title={i.title}
                subtitle={[f.subtitle, f.when].filter(Boolean).join(' · ')}
                after={<RowAction>{actionOf(i) === 'result' ? m.resultShort : f.action}</RowAction>}
                onClick={() => p.onOpen(i)}
              />
            );
          })}
        </Section>
      )}
    </>
  );
}

const Scheduled = ({ items, nowMs }: { items: readonly MyOnlineTestItem[]; nowMs: number }) =>
  items.length === 0 ? null : (
    <Section title={h.scheduled}>
      {items.map((i) => (
        <ListItem
          key={i.testId}
          before={<ToneIcon icon={ClipboardCheck} tone="slate" />}
          title={i.title}
          subtitle={`${factsOf(i)} · ${h.startsAt.replace('{when}', whenText(i.opensAt, nowMs))}`}
        />
      ))}
    </Section>
  );

const doneFacts = (x: DoneTest) =>
  'online' in x
    ? { title: x.online.title, percent: x.online.attempt?.score?.percent ?? null, online: x.online }
    : { title: x.paper.title, percent: x.paper.percent, online: null };

/** Foizi yoʻq test: topshirilmagan yoki balli hali yopiq. */
const NoPercent = ({ handed }: { handed: boolean }) => (
  <StatusChip tone={handed ? 'muted' : 'danger'}>{handed ? m.submitted : m.missed}</StatusChip>
);

/** Tugagan test: foizi chiziqda. Qogʻoz testning savollari ilovada yoʻq — bosilmaydi. */
function DoneRow({ x, onOpen }: { x: DoneTest; onOpen: Open }) {
  const { title, percent, online } = doneFacts(x);
  const open = online && actionOf(online) !== 'none' ? () => onOpen(online) : undefined;
  return (
    <ListItem
      before={<ToneIcon icon={ClipboardCheck} tone="blue" />}
      title={title}
      subtitle={dayText(x.date)}
      bar={percent === null ? undefined : { percent, tone: testBar(percent) }}
      after={
        percent === null ? (
          <NoPercent handed={Boolean(online?.attempt)} />
        ) : (
          <b className="text-[17px] text-text tabular-nums">{pctText(percent)}</b>
        )
      }
      onClick={open}
    />
  );
}

type Filter = 'all' | 'open' | 'done';

export interface StudentTestsProps {
  tests: StudentTests;
  nowMs: number;
  onOpen: Open;
  /** Qogʻoz test natijalari kelmadi — qayta soʻrash. */
  onRetry?: (() => void) | undefined;
}

/** M-STU-06 Testlar (T-564): ochiq test koʻk kartada, oldingilari natija chizigʻi bilan. */
export function StudentTestsView({ tests, nowMs, onOpen, onRetry }: StudentTestsProps) {
  const [filter, setFilter] = useState<Filter>('all');
  const { open, scheduled, done } = tests;
  const total = open.length + scheduled.length + done.length;
  const shown = { all: total, open: open.length, done: done.length }[filter];
  return (
    <main className="flex flex-col gap-3.5 px-3.5 pt-3 pb-6 desk:gap-5 desk:@container">
      <h1 className="px-1 text-2xl font-bold text-text">{h.title}</h1>
      {total === 0 ? (
        <EmptyState title={m.empty} hint={m.emptyHint} />
      ) : (
        <>
          <FilterBar label={h.filter}>
            <Pills
              label={h.filter}
              value={filter}
              onChange={setFilter}
              options={[
                { value: 'all', label: h.all },
                { value: 'open', label: h.open.replace('{n}', String(open.length)) },
                { value: 'done', label: h.done.replace('{n}', String(done.length)) },
              ]}
            />
          </FilterBar>
          {shown === 0 && (
            <p className="py-10 text-center text-base text-text-muted">{h.emptyFilter}</p>
          )}
          <DeskColumns
            tight
            left={
              <>
                {filter !== 'done' && <OpenTests items={open} nowMs={nowMs} onOpen={onOpen} />}
                {filter === 'all' && <Scheduled items={scheduled} nowMs={nowMs} />}
              </>
            }
            right={
              filter !== 'open' &&
              done.length > 0 && (
                <Section title={m.previous} note={m.myResult}>
                  {done.map((x) => (
                    <DoneRow
                      key={'online' in x ? x.online.testId : x.paper.testId}
                      x={x}
                      onOpen={onOpen}
                    />
                  ))}
                </Section>
              )
            }
          />
        </>
      )}
      {onRetry && (
        <Section>
          <ListItem title={m.paperFailed} subtitle={t.states.retry} chevron onClick={onRetry} />
        </Section>
      )}
    </main>
  );
}

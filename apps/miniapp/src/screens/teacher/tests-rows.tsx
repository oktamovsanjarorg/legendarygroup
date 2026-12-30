import type { TeacherTestItem } from '@lg/contracts';
import { miniappMessages as t } from '@lg/i18n';
import { type IconTone, ListItem, NowCard, RowAction, ToneIcon } from '@lg/ui-tg';
import { ClipboardCheck, Pencil, Send } from 'lucide-react';
import { Fragment } from 'react';
import { pctText, testBar } from '../../data/results-format.js';
import { targetNames } from '../../data/test-whom.js';
import { dayText, untilText, whenText } from '../../data/test-when.js';

const h = t.testsHub;

/** Topshirib, keyin guruhdan chiqqan oʻquvchi ham sanaladi — «31 tadan 32 tasi» boʻlib qolmasin. */
export const audienceOf = (x: { audience: number; submitted: number }) =>
  Math.max(x.audience, x.submitted);

export const submittedText = (x: { audience: number; submitted: number }) =>
  h.submitted.replace('{total}', String(audienceOf(x))).replace('{done}', String(x.submitted));

const donePercent = (x: TeacherTestItem) =>
  audienceOf(x) === 0 ? 0 : (x.submitted / audienceOf(x)) * 100;

const names = (x: TeacherTestItem) => targetNames(x.groups, x.students);

/** Qisqa maʼlumotlar «·» bilan. Har biri butun koʻchadi: tor ekranda «9-A» yoki «18-dekabr» oʻrtasidan boʻlinmaydi. */
const line = (...parts: (string | null | false | undefined)[]) =>
  parts
    .filter((x) => !!x)
    .map((x, i, all) => (
      <Fragment key={i}>
        <span className="inline-block">
          {x}
          {i < all.length - 1 && ' ·'}
        </span>{' '}
      </Fragment>
    ));

export interface TestRowProps {
  test: TeacherTestItem;
  nowMs: number;
  tone: (x: TeacherTestItem) => IconTone;
  onOpen: (test: TeacherTestItem) => void;
  /** Kompyuterda oʻngda ochiq turgan test. */
  openId?: string | undefined;
}

const Value = ({ children }: { children: string }) => (
  <b className="text-[17px] text-text tabular-nums">{children}</b>
);

export const RunningCard = ({ test: x, nowMs, onOpen }: TestRowProps) => (
  <NowCard
    label={h.running}
    when={x.closesAt ? untilText(x.closesAt, nowMs) : undefined}
    title={x.title}
    subtitle={line(names(x), submittedText(x))}
    percent={donePercent(x)}
    onClick={() => onOpen(x)}
  />
);

export const RunningRow = ({ test: x, nowMs, tone, onOpen, openId }: TestRowProps) => (
  <ListItem
    before={<ToneIcon icon={ClipboardCheck} tone={tone(x)} />}
    title={x.title}
    subtitle={line(names(x), x.closesAt && untilText(x.closesAt, nowMs))}
    bar={{ percent: donePercent(x), tone: 'blue' }}
    after={
      <span aria-label={submittedText(x)}>
        <Value>{`${x.submitted}/${audienceOf(x)}`}</Value>
      </span>
    }
    selected={x.id === openId}
    onClick={() => onOpen(x)}
  />
);

export const ScheduledRow = ({ test: x, nowMs, tone, onOpen, openId }: TestRowProps) => (
  <ListItem
    before={<ToneIcon icon={ClipboardCheck} tone={tone(x)} />}
    title={x.title}
    subtitle={line(names(x), x.opensAt && h.startsAt.replace('{when}', whenText(x.opensAt, nowMs)))}
    chevron
    selected={x.id === openId}
    onClick={() => onOpen(x)}
  />
);

export const NoScoresRow = ({ test: x, onOpen, openId }: TestRowProps) => (
  <ListItem
    before={<ToneIcon icon={Pencil} tone="slate" />}
    title={x.title}
    subtitle={line(h.paper, names(x))}
    after={<RowAction>{h.enterScores}</RowAction>}
    selected={x.id === openId}
    onClick={() => onOpen(x)}
  />
);

/** Onlayn testda — savollar soni; qogʻoz testda — nechta oʻquvchining balli yozilgani. */
function unsentFacts(x: TeacherTestItem) {
  if (x.mode === 'offline')
    return line(
      names(x),
      h.scored.replace('{total}', String(audienceOf(x))).replace('{done}', String(x.submitted)),
    );
  // Javoblari yozilmagan qoralamada son shartli 1 — koʻrsatilmaydi.
  const n = x.questionCount ?? 0;
  const count = n > 1 && h.questions.replace('{n}', String(n));
  return x.paper ? line(names(x), count) : line(count, names(x) || h.toNobody);
}

export const UnsentRow = ({ test: x, tone, onOpen, openId }: TestRowProps) => (
  <ListItem
    before={<ToneIcon icon={Send} tone={tone(x)} />}
    title={x.title}
    subtitle={unsentFacts(x)}
    after={<RowAction>{h.send}</RowAction>}
    selected={x.id === openId}
    onClick={() => onOpen(x)}
  />
);

export const FinishedRow = ({ test: x, tone, onOpen, openId }: TestRowProps) => (
  <ListItem
    before={<ToneIcon icon={ClipboardCheck} tone={tone(x)} />}
    title={x.title}
    subtitle={line(names(x), dayText(x.date), x.averagePercent === null && h.nobodyDone)}
    bar={
      x.averagePercent === null
        ? undefined
        : { percent: x.averagePercent, tone: testBar(x.averagePercent) }
    }
    after={x.averagePercent !== null && <Value>{pctText(x.averagePercent)}</Value>}
    selected={x.id === openId}
    onClick={() => onOpen(x)}
  />
);

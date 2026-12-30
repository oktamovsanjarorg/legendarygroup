import type {
  OnlineTestView,
  TestAnalysisView,
  TestRaschView,
  TestResultItem,
} from '@lg/contracts';
import { miniappMessages as t } from '@lg/i18n';
import {
  ActionSheet,
  HeroCard,
  ListItem,
  type QuickAction,
  QuickActions,
  Section,
  Segmented,
  ToneIcon,
  useMainButton,
} from '@lg/ui-tg';
import {
  AlertTriangle,
  FileText,
  Flag,
  KeyRound,
  Play,
  RotateCcw,
  ScanLine,
  Send,
  Trophy,
} from 'lucide-react';
import { type ReactNode, useState } from 'react';
import { pctText } from '../../data/results-format.js';
import { untilText, whenText } from '../../data/test-when.js';
import { targetNames } from '../../data/test-whom.js';
import { OnlineRasch } from './online-rasch.js';
import { averageOf, Hardest, OnlineResults } from './online-results.js';
import { QuestionsTab, WhomTab } from './online-tabs.js';
import { audienceOf } from './tests-rows.js';

const m = t.onlineTeacher;

type Tab = 'results' | 'questions' | 'whom';

interface Props {
  test: OnlineTestView;
  analysis: TestAnalysisView;
  /** F-07: o'quvchilar natijalari (yuklanmagan bo'lsa yo'q). */
  results?: readonly TestResultItem[] | undefined;
  resultsFailed?: boolean;
  onRetryResults: () => void;
  /** T-281: Rasch daraja (yuklanmagan bo'lsa yo'q). */
  rasch?: TestRaschView | undefined;
  busy?: boolean;
  onOpen: () => void;
  onClose: () => void;
  onEditKey: () => void;
  /** Yuborilgan testga guruh yoki oʻquvchi qoʻshish (T-535). */
  onWhom: () => void;
  /** Eʼlon qilingan test: oʻrinlar, boʻlimlar, PDF/Excel. */
  onResults?: (() => void) | undefined;
  /** Eʼlondan keyin kelgan natijalarni ota-onalarga yuborish. */
  onSendResults?: (() => void) | undefined;
  nowMs: number;
  /** T-279: qogʻoz javoblarini kiritish. */
  onPaper: () => void;
  /** Savollar fayli: holati (`FilePicker` — sahifada) va faylni tanlash. */
  file: ReactNode;
  onFile: () => void;
}

const submittedOf = (p: Pick<Props, 'results' | 'analysis'>) =>
  p.results?.length ?? p.analysis.attempts;

function stateText({ test, nowMs }: Pick<Props, 'test' | 'nowMs'>): string {
  const { opensAt, closesAt } = test.settings;
  if (test.state === 'scheduled' && opensAt)
    return t.testsHub.startsAt.replace('{when}', whenText(opensAt, nowMs));
  if (test.state === 'open' && closesAt) return untilText(closesAt, nowMs);
  return m[test.state];
}

/** Ikki asosiy son: nechtasi topshirdi va oʻrtacha natija. */
function Hero(p: Props) {
  const submitted = submittedOf(p);
  const total = audienceOf({ audience: p.test.audience, submitted });
  return (
    <HeroCard
      cells={[
        {
          key: 'done',
          value: `${submitted}/${total}`,
          label: m.submittedLabel,
          note: stateText(p),
        },
        {
          key: 'avg',
          value: pctText(averageOf(p.results ?? [])),
          label: t.testsHub.average,
        },
      ]}
    />
  );
}

const STATE_ACTION = {
  open: { label: m.finishShort, icon: Flag, tone: 'red' },
  scheduled: { label: m.startNow, icon: Play, tone: 'green' },
  closed: { label: m.reopenTest, icon: RotateCcw, tone: 'green' },
} as const;

/** Holatni oʻzgartirish oʻquvchi yoki ota-onaga xabar yuboradi — shuning uchun bir marta soʻraladi. */
const CONFIRM = {
  open: { text: m.closeConfirm, action: m.closeTest },
  scheduled: { text: m.startConfirm, action: m.startNow },
  closed: { text: m.reopenConfirm, action: m.reopenTest },
} as const;

/** Toʻrt ish bitta qatorda; yuborilmagan testda «Testni ochish» — pastki asosiy tugma. */
function Actions(p: Props & { onQuestions: () => void }) {
  const [asking, setAsking] = useState(false);
  const { state } = p.test;
  const left = Math.max(0, p.test.audience - submittedOf(p));
  const change: QuickAction[] =
    state === 'draft'
      ? []
      : [{ key: 'state', ...STATE_ACTION[state], onClick: () => !p.busy && setAsking(true) }];
  const ask = state === 'draft' ? null : CONFIRM[state];
  return (
    <>
      <QuickActions
        oneRow
        items={[
          { key: 'key', label: m.keyTitle, icon: KeyRound, tone: 'amber', onClick: p.onEditKey },
          {
            key: 'file',
            label: m.fileLabel,
            icon: FileText,
            tone: 'blue',
            onClick: p.onQuestions,
          },
          { key: 'paper', label: m.paperShort, icon: ScanLine, tone: 'violet', onClick: p.onPaper },
          ...change,
        ]}
        fill
      />
      {ask && (
        <ActionSheet
          open={asking}
          title={
            state === 'open' && left > 0
              ? `${ask.text} ${m.closeLeft.replace('{n}', String(left))}`
              : ask.text
          }
          cancelLabel={t.attendance.cancel}
          onClose={() => setAsking(false)}
          actions={[
            {
              label: ask.action,
              tone: state === 'open' ? 'danger' : 'default',
              onSelect: () => {
                setAsking(false);
                (state === 'open' ? p.onClose : p.onOpen)();
              },
            },
          ]}
        />
      )}
    </>
  );
}

/** Kalitda javobi yoʻq savol: test ochilmaydi yoki notoʻgʻri baholanadi. */
function KeyWarning({ test, onEditKey }: Pick<Props, 'test' | 'onEditKey'>) {
  if (test.keyCount >= test.questionCount) return null;
  return (
    <button
      type="button"
      onClick={onEditKey}
      className="flex min-h-12 items-center gap-2.5 rounded-2xl bg-warning-bg px-3.5 py-2 text-left text-[15px] font-semibold text-warning"
    >
      <AlertTriangle className="size-5 shrink-0" aria-hidden />
      {m.keyMissing
        .replace('{done}', String(test.keyCount))
        .replace('{total}', String(test.questionCount))}
    </button>
  );
}

/** Kompyuterda: chapda topshirganlar, oʻngda savollar tahlili. */
const PAIR = 'flex flex-col gap-3.5 @xl:grid @xl:grid-cols-2 @xl:items-start @xl:gap-5';

function ResultsTab(p: Props) {
  return (
    <>
      {(p.onSendResults ?? p.onResults) && (
        <Section>
          {p.onSendResults && (
            <ListItem
              before={<ToneIcon icon={Send} tone="blue" />}
              title={m.sendResults}
              subtitle={m.sendResultsHint}
              onClick={p.onSendResults}
            />
          )}
          {p.onResults && (
            <ListItem
              before={<ToneIcon icon={Trophy} tone="amber" />}
              title={t.tests.resultsSection}
              subtitle={t.tests.resultsHint}
              chevron
              onClick={p.onResults}
            />
          )}
        </Section>
      )}
      <div className={PAIR}>
        <OnlineResults
          results={p.results}
          failed={p.resultsFailed === true}
          onRetry={p.onRetryResults}
        />
        <div className="flex min-w-0 flex-col gap-3.5 empty:hidden desk:gap-5">
          <Hardest analysis={p.analysis} />
          {p.rasch && <OnlineRasch rasch={p.rasch} />}
        </div>
      </div>
    </>
  );
}

const facts = (test: OnlineTestView) =>
  [
    targetNames(test.targets.groups, test.targets.students.length),
    t.testsHub.questions.replace('{n}', String(test.questionCount)),
    test.settings.timeLimitMin && m.timeLimitN.replace('{n}', String(test.settings.timeLimitMin)),
  ]
    .filter(Boolean)
    .join(' · ');

/** MT-14 Onlayn test sahifasi (FR-TST-3…7, T-555): ikki asosiy son, toʻrt ish, uch boʻlim. */
export function OnlinePageView(p: Props) {
  const { test } = p;
  const [tab, setTab] = useState<Tab>('results');
  useMainButton({
    text: m.openTest,
    onClick: p.onOpen,
    loading: p.busy,
    visible: test.state === 'draft',
  });
  return (
    <main className="flex flex-col gap-3.5 px-3.5 pt-3 pb-6 desk:@container">
      <header className="px-1">
        <h1 className="text-2xl leading-tight font-bold break-words text-text">{test.title}</h1>
        <p className="text-[15px] break-words text-text-muted">{facts(test)}</p>
      </header>
      <Hero {...p} />
      <KeyWarning test={test} onEditKey={p.onEditKey} />
      <Actions
        {...p}
        onQuestions={() => {
          setTab('questions');
          if (test.fileId === null) p.onFile();
        }}
      />
      <Segmented<Tab>
        label={m.tabsLabel}
        value={tab}
        onChange={setTab}
        options={[
          { value: 'results', label: m.tabs.results },
          { value: 'questions', label: m.tabs.questions },
          { value: 'whom', label: m.tabs.whom.replace('{n}', String(test.audience)) },
        ]}
      />
      {tab === 'results' && <ResultsTab {...p} />}
      {tab === 'questions' && (
        <QuestionsTab test={test} analysis={p.analysis} file={p.file} onEditKey={p.onEditKey} />
      )}
      {tab === 'whom' && <WhomTab test={test} onWhom={p.onWhom} />}
    </main>
  );
}

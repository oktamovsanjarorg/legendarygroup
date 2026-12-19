import type {
  OnlineTestView,
  TestAnalysisView,
  TestRaschView,
  TestResultItem,
} from '@lg/contracts';
import { formatDateTime, miniappMessages as t } from '@lg/i18n';
import type { ReactNode } from 'react';
import {
  type ChipTone,
  ListItem,
  Section,
  StatusChip,
  useMainButton,
  useSecondaryButton,
} from '@lg/ui-tg';
import { OnlineResults } from './online-results.js';
import { OnlineRasch } from './online-rasch.js';

const m = t.onlineTeacher;

const STATE: Record<OnlineTestView['state'], { tone: ChipTone; text: string }> = {
  draft: { tone: 'muted', text: m.draft },
  scheduled: { tone: 'info', text: m.scheduled },
  open: { tone: 'success', text: m.open },
  closed: { tone: 'muted', text: m.closed },
};

interface Props {
  test: OnlineTestView;
  analysis: TestAnalysisView;
  /** F-07: o'quvchilar natijalari (yuklanmagan bo'lsa yo'q). */
  results?: readonly TestResultItem[];
  /** T-281: Rasch daraja (yuklanmagan bo'lsa yo'q). */
  rasch?: TestRaschView;
  busy?: boolean;
  onOpen: () => void;
  onClose: () => void;
  onEditKey: () => void;
  /** T-279: qogʻoz javoblarini kiritish. */
  onPaper: () => void;
  /** Savollar fayli (`FilePicker` — sahifada). */
  file: ReactNode;
}

function Summary({ test, analysis }: Pick<Props, 'test' | 'analysis'>) {
  const s = test.settings;
  const keyIncomplete = test.keyCount < test.questionCount;
  const facts = [
    s.timeLimitMin ? m.timeLimitN.replace('{n}', String(s.timeLimitMin)) : null,
    s.closesAt && test.state !== 'closed'
      ? m.closesAt2.replace('{time}', formatDateTime(new Date(s.closesAt)))
      : null,
  ].filter(Boolean);
  return (
    <section className="flex flex-col gap-2 rounded-xl bg-surface-alt p-4">
      <div className="flex flex-wrap items-center gap-2">
        <StatusChip tone={STATE[test.state].tone}>{STATE[test.state].text}</StatusChip>
        {keyIncomplete && (
          <StatusChip tone="warning">
            {m.keyMissing
              .replace('{done}', String(test.keyCount))
              .replace('{total}', String(test.questionCount))}
          </StatusChip>
        )}
      </div>
      <p className="text-text">
        {m.submitted}: <b className="tabular-nums">{analysis.attempts}</b>
      </p>
      {facts.length > 0 && <p className="text-sm text-text-muted">{facts.join(' · ')}</p>}
    </section>
  );
}

function Hardest({ analysis }: Pick<Props, 'analysis'>) {
  const byQ = new Map(analysis.questions.map((q) => [q.q, q]));
  const rows = analysis.attempts ? analysis.hardest.flatMap((q) => byQ.get(q) ?? []) : [];
  return (
    <Section title={m.hardest}>
      {rows.length === 0 ? (
        <p className="px-4 py-3 text-sm text-text-muted">{m.hardestEmpty}</p>
      ) : (
        rows.map((q) => (
          <ListItem
            key={q.q}
            title={m.questionRow.replace('{q}', String(q.q))}
            subtitle={[
              m.correctPct.replace('{n}', String(q.correctPct)),
              m.blankPct.replace('{n}', String(q.blankPct)),
            ].join(' · ')}
            after={<span className="font-semibold text-text tabular-nums">{q.correctPct}%</span>}
          />
        ))
      )}
    </Section>
  );
}

/** MT-14 Onlayn test sahifasi (FR-TST-3…7): holat, topshirganlar, eng qiyin savollar; ochish/yopish, kalit. */
export function OnlinePageView({
  test,
  analysis,
  results,
  rasch,
  busy,
  onOpen,
  onClose,
  onEditKey,
  onPaper,
  file,
}: Props) {
  const canOpen = test.state === 'draft' || test.state === 'closed';
  useMainButton({
    text: test.state === 'open' ? m.closeTest : m.openTest,
    onClick: test.state === 'open' ? onClose : onOpen,
    visible: test.state === 'open' || canOpen,
    loading: busy,
  });
  useSecondaryButton({ text: m.editKey, onClick: onEditKey });
  return (
    <main className="flex flex-col gap-4 p-2 pt-3 pb-6">
      <header className="px-2">
        <h1 className="text-xl font-semibold text-text">{test.title}</h1>
        <p className="text-sm text-text-muted">{m.pageTitle}</p>
      </header>
      <Summary test={test} analysis={analysis} />
      {results && <OnlineResults results={results} />}
      {rasch && <OnlineRasch rasch={rasch} />}
      <Hardest analysis={analysis} />
      {file}
      <Section>
        <ListItem title={m.paperEnter} subtitle={m.paperEnterHint} chevron onClick={onPaper} />
      </Section>
    </main>
  );
}

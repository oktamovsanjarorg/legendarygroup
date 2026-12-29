import type {
  OnlineTestView,
  TestAnalysisView,
  TestRaschView,
  TestResultItem,
} from '@lg/contracts';
import { miniappMessages as t } from '@lg/i18n';
import type { ReactNode } from 'react';
import {
  type ChipTone,
  ListItem,
  Section,
  StatusChip,
  useMainButton,
  useSecondaryButton,
} from '@lg/ui-tg';
import { Send, Trophy, Users } from 'lucide-react';
import { untilText, whenText } from '../../data/test-when.js';
import { targetNames } from '../../data/test-whom.js';
import { OnlineResults } from './online-results.js';
import { OnlineRasch } from './online-rasch.js';
import { submittedText } from './tests-home.js';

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
  /** Yuborilgan testga guruh yoki oʻquvchi qoʻshish (T-535). */
  onWhom: () => void;
  /** Eʼlon qilingan test: oʻrinlar, boʻlimlar, PDF/Excel. */
  onResults?: () => void;
  /** Eʼlondan keyin kelgan natijalarni ota-onalarga yuborish. */
  onSendResults?: () => void;
  nowMs: number;
  /** T-279: qogʻoz javoblarini kiritish. */
  onPaper: () => void;
  /** Savollar fayli (`FilePicker` — sahifada). */
  file: ReactNode;
}

function Summary({ test, analysis, results, nowMs }: Omit<Props, 'file'>) {
  const s = test.settings;
  const submitted = results?.length ?? analysis.attempts;
  const keyIncomplete = test.keyCount < test.questionCount;
  const facts = [
    test.state === 'scheduled' && s.opensAt
      ? t.testsHub.startsAt.replace('{when}', whenText(s.opensAt, nowMs))
      : null,
    s.timeLimitMin ? m.timeLimitN.replace('{n}', String(s.timeLimitMin)) : null,
    s.closesAt && test.state !== 'closed' ? untilText(s.closesAt, nowMs) : null,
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
      <p className="font-semibold text-text tabular-nums">
        {submittedText({ audience: test.audience, submitted })}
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

/** Kimga berilgani va natija bilan qilinadigan ishlar. */
function Actions({ test, onWhom, onResults, onSendResults }: Omit<Props, 'file'>) {
  const names = targetNames(test.targets.groups, test.targets.students.length);
  return (
    <Section>
      <ListItem
        before={<Users className="size-5 text-accent" aria-hidden />}
        title={names ? t.newTest.whom.replace('{names}', names) : t.testsHub.nobodyYet}
        subtitle={t.testsHub.students.replace('{n}', String(test.audience))}
        chevron
        onClick={onWhom}
      />
      {onSendResults && (
        <ListItem
          before={<Send className="size-5 text-link" aria-hidden />}
          title={m.sendResults}
          subtitle={m.sendResultsHint}
          onClick={onSendResults}
        />
      )}
      {onResults && (
        <ListItem
          before={<Trophy className="size-5" aria-hidden />}
          title={t.tests.resultsSection}
          subtitle={t.tests.resultsHint}
          chevron
          onClick={onResults}
        />
      )}
    </Section>
  );
}

function usePageButtons({ test, busy, onOpen, onClose, onEditKey }: Props) {
  const open = test.state === 'open';
  const text = {
    open: m.closeTest,
    draft: m.openTest,
    closed: m.reopenTest,
    scheduled: m.startNow,
  }[test.state];
  useMainButton({ text, onClick: open ? onClose : onOpen, loading: busy });
  useSecondaryButton({ text: m.editKey, onClick: onEditKey });
}

/** MT-14 Onlayn test sahifasi (FR-TST-3…7): holat, topshirganlar, eng qiyin savollar; kimga, kalit. */
export function OnlinePageView(p: Props) {
  const { test, results, rasch } = p;
  usePageButtons(p);
  return (
    <main className="flex flex-col gap-4 px-3.5 pt-3 pb-6">
      <header className="px-1">
        <h1 className="break-words text-xl font-semibold text-text">{test.title}</h1>
        <p className="text-sm text-text-muted">
          {t.testsHub.questions.replace('{n}', String(test.questionCount))}
        </p>
      </header>
      <Summary {...p} />
      <Actions {...p} />
      {results && <OnlineResults results={results} />}
      {rasch && <OnlineRasch rasch={rasch} />}
      <Hardest analysis={p.analysis} />
      {p.file}
      <Section>
        <ListItem title={m.paperEnter} subtitle={m.paperEnterHint} chevron onClick={p.onPaper} />
      </Section>
    </main>
  );
}

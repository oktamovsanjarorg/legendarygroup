import type {
  OnlineTestView,
  TestAnalysisView,
  TestRaschView,
  TestResultItem,
} from '@lg/contracts';
import { formatYmd, miniappMessages as t } from '@lg/i18n';
import { ActionSheet, HeroCard, ListItem, Section, ToneIcon, useMainButton } from '@lg/ui-tg';
import { KeyRound, Trophy } from 'lucide-react';
import { useState } from 'react';
import { pctText } from '../../data/results-format.js';
import { targetNames } from '../../data/test-whom.js';
import { OnlineRasch } from './online-rasch.js';
import { averageOf, Hardest, Note, OnlineResults, QuestionBar } from './online-results.js';

const m = t.paperTest;

interface Props {
  test: OnlineTestView;
  analysis: TestAnalysisView;
  results?: readonly TestResultItem[] | undefined;
  resultsFailed: boolean;
  onRetryResults: () => void;
  rasch?: TestRaschView | undefined;
  /** Oʻrinlar, PDF va Excel. */
  onTable: () => void;
  onEditKey: () => void;
  sending: boolean;
  onSend: () => void;
}

const facts = (test: OnlineTestView) =>
  [
    targetNames(test.targets.groups, test.targets.students.length),
    formatYmd(test.date),
    // «30 savol» ikki qatorga boʻlinmaydi
    t.testsHub.questions.replace('{n}', String(test.questionCount)).replace(' ', '\u00a0'),
  ].join(' · ');

function Links({ test, onTable, onEditKey }: Props) {
  return (
    <Section>
      <ListItem
        before={<ToneIcon icon={Trophy} tone="amber" />}
        title={m.table}
        subtitle={m.tableHint}
        chevron
        onClick={onTable}
      />
      {/* «Toʻgʻri/notoʻgʻri» faylida variant harfi yoʻq — kalit ham yoʻq. */}
      {test.settings.paper === 'answers' && (
        <ListItem
          before={<ToneIcon icon={KeyRound} tone="violet" />}
          title={t.onlineTeacher.keyTitle}
          subtitle={t.onlineTeacher.keyRegradeHint}
          chevron
          onClick={onEditKey}
        />
      )}
    </Section>
  );
}

/** Yuborish qaytarilmaydi — bir marta soʻraladi. */
const SendSheet = (p: { open: boolean; onClose: () => void; onSend: () => void }) => (
  <ActionSheet
    open={p.open}
    title={m.sendAsk}
    cancelLabel={m.sendLater}
    onClose={p.onClose}
    actions={[{ label: m.send, onSelect: () => (p.onClose(), p.onSend()) }]}
  />
);

/** Kompyuterda: chapda natijalar, oʻngda Rasch va savollar. */
const PAIR = 'flex flex-col gap-3.5 @xl:grid @xl:grid-cols-2 @xl:items-start @xl:gap-5';

/**
 * T-586: natijasi Exceldan kelgan savolli qogʻoz test. Onlayn testdagi hisob (foiz, Rasch, qiyin savollar), lekin
 * ochish/yopish va savollar fayli yoʻq; ota-onaga faqat pastdagi tugma bilan yuboriladi.
 */
export function PaperPageView(p: Props) {
  const { test, analysis } = p;
  const [asking, setAsking] = useState(false);
  const unsent = !test.published || test.unsentResults;
  useMainButton({
    text: m.send,
    onClick: () => setAsking(true),
    loading: p.sending,
    visible: unsent && !asking && analysis.attempts > 0,
  });
  return (
    <main className="flex flex-col gap-3.5 px-3.5 pt-3 pb-6 desk:@container">
      <header className="px-1">
        <h1 className="text-2xl leading-tight font-bold break-words text-text">{test.title}</h1>
        <p className="text-[15px] break-words text-text-muted">{facts(test)}</p>
      </header>
      <HeroCard
        cells={[
          {
            key: 'done',
            value: String(p.results?.length ?? analysis.attempts),
            label: m.people,
            note: unsent ? m.unsent : m.sent,
          },
          {
            key: 'avg',
            value: pctText(averageOf(p.results ?? [])),
            label: t.testsHub.average,
          },
        ]}
      />
      <Links {...p} />
      <div className={PAIR}>
        <OnlineResults
          results={p.results}
          failed={p.resultsFailed}
          onRetry={p.onRetryResults}
          title={m.results}
        />
        <div className="flex min-w-0 flex-col gap-3.5 empty:hidden desk:gap-5">
          {p.rasch && <OnlineRasch rasch={p.rasch} />}
          <Hardest analysis={analysis} />
        </div>
      </div>
      <Section title={t.onlineTeacher.allQuestions} note={t.onlineTeacher.correctNote} columns>
        {analysis.attempts === 0 && <Note>{t.onlineTeacher.nobodyDone}</Note>}
        {analysis.attempts > 0 &&
          [...analysis.questions]
            .sort((a, b) => a.q - b.q)
            .map((q) => <QuestionBar key={q.q} q={q} />)}
      </Section>
      <SendSheet open={asking} onClose={() => setAsking(false)} onSend={p.onSend} />
    </main>
  );
}

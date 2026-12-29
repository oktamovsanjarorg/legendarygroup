import type { TeacherTestItem } from '@lg/contracts';
import { miniappMessages as t } from '@lg/i18n';
import { ListItem, PrimaryButton, Section, Segmented, StatusChip } from '@lg/ui-tg';
import { ClipboardCheck, FileUp, ListChecks, Plus } from 'lucide-react';
import { type ReactNode, useState } from 'react';
import { targetNames } from '../../data/test-whom.js';
import { dayText, untilText, whenText } from '../../data/test-when.js';

const h = t.testsHub;

interface Props {
  tests: readonly TeacherTestItem[];
  nowMs: number;
  /** Bitta guruh ichida ochilgan boʻlsa — guruh nomi. */
  groupName?: string;
  onNew: () => void;
  onOpen: (test: TeacherTestItem) => void;
  /** Faqat guruh ichida: savollarni yozish/yuklash va qogʻoz test ballari. */
  onWriteQuestions?: () => void;
  onPaperScores?: () => void;
}

type Filter = 'all' | 'open' | 'done';

const icon = (color = 'text-accent') => (
  <ClipboardCheck className={`size-5 ${color}`} aria-hidden />
);

/** Topshirib, keyin guruhdan chiqqan oʻquvchi ham sanaladi — «31 tadan 32 tasi» boʻlib qolmasin. */
export const submittedText = (x: { audience: number; submitted: number }) =>
  h.submitted
    .replace('{total}', String(Math.max(x.audience, x.submitted)))
    .replace('{done}', String(x.submitted));

const names = (x: TeacherTestItem) => targetNames(x.groups, x.students);
const line = (...parts: (string | null)[]) => parts.filter(Boolean).join(' · ');
const action = (text: string) => <span className="font-semibold text-link">{text}</span>;

type RowProps = Pick<Props, 'nowMs' | 'onOpen'> & { test: TeacherTestItem };

function RunningRow({ test: x, nowMs, onOpen }: RowProps) {
  const planned = x.state === 'scheduled' && x.opensAt;
  const time = planned
    ? h.startsAt.replace('{when}', whenText(planned, nowMs))
    : x.closesAt && untilText(x.closesAt, nowMs);
  return (
    <ListItem
      before={icon(planned ? undefined : 'text-success')}
      title={x.title}
      subtitle={line(names(x), time || null)}
      meta={!planned && <StatusChip tone="success">{submittedText(x)}</StatusChip>}
      chevron
      onClick={() => onOpen(x)}
    />
  );
}

function UnsentRow({ test: x, onOpen }: RowProps) {
  const paper = x.mode === 'offline';
  // Javoblari yozilmagan qoralamada son shartli 1 — koʻrsatilmaydi.
  const n = x.questionCount ?? 0;
  const count = n > 1 && h.questions.replace('{n}', String(n));
  return (
    <ListItem
      before={icon()}
      title={x.title}
      subtitle={line(paper ? h.paper : count || null, names(x) || h.toNobody)}
      after={action(paper ? h.enterScores : h.send)}
      onClick={() => onOpen(x)}
    />
  );
}

function FinishedRow({ test: x, onOpen }: RowProps) {
  return (
    <ListItem
      before={icon()}
      title={x.title}
      subtitle={line(names(x), dayText(x.date))}
      after={x.averagePercent !== null && <b className="text-text">{x.averagePercent}%</b>}
      chevron
      onClick={() => onOpen(x)}
    />
  );
}

function Rows(p: {
  title: string;
  tests: readonly TeacherTestItem[];
  row: (x: TeacherTestItem) => ReactNode;
}) {
  return p.tests.length > 0 && <Section title={p.title}>{p.tests.map(p.row)}</Section>;
}

function Lists({ tests, nowMs, onOpen, filter }: Omit<Props, 'onNew'> & { filter: Filter }) {
  const by = (state: TeacherTestItem['state']) => tests.filter((x) => x.state === state);
  const common = { nowMs, onOpen };
  const all = filter === 'all';
  return (
    <>
      {filter !== 'done' && (
        <Rows
          title={h.running}
          tests={by('open')}
          row={(x) => <RunningRow key={x.id} test={x} {...common} />}
        />
      )}
      {all && (
        <Rows
          title={h.scheduled}
          tests={by('scheduled')}
          row={(x) => <RunningRow key={x.id} test={x} {...common} />}
        />
      )}
      {all && (
        <Rows
          title={h.unsent}
          tests={by('draft')}
          row={(x) => <UnsentRow key={x.id} test={x} {...common} />}
        />
      )}
      {filter !== 'open' && (
        <Rows
          title={h.finished}
          tests={by('closed')}
          row={(x) => <FinishedRow key={x.id} test={x} {...common} />}
        />
      )}
    </>
  );
}

function OtherWays({
  onWriteQuestions,
  onPaperScores,
}: Pick<Props, 'onWriteQuestions' | 'onPaperScores'>) {
  if (!onWriteQuestions && !onPaperScores) return null;
  return (
    <Section title={h.otherWays}>
      {onWriteQuestions && (
        <ListItem
          before={<FileUp className="size-5" aria-hidden />}
          title={h.writeQuestions}
          subtitle={h.writeQuestionsHint}
          chevron
          onClick={onWriteQuestions}
        />
      )}
      {onPaperScores && (
        <ListItem
          before={<ListChecks className="size-5" aria-hidden />}
          title={h.paperScores}
          subtitle={h.paperScoresHint}
          chevron
          onClick={onPaperScores}
        />
      )}
    </Section>
  );
}

const Hint = ({ title, text }: { title: string; text?: string }) => (
  <div className="px-6 py-10 text-center">
    <p className="text-lg font-semibold text-text">{title}</p>
    {text && <p className="mt-1 text-base text-text-muted">{text}</p>}
  </div>
);

/** MT-07 «Testlar» (T-535): hamma guruhlar bitta roʻyxatda; guruh sahifasida — shu guruhniki. */
export function TestsHomeView(p: Props) {
  const [filter, setFilter] = useState<Filter>('all');
  const open = p.tests.filter((x) => x.state === 'open').length;
  const done = p.tests.filter((x) => x.state === 'closed').length;
  const empty = (filter === 'open' && open === 0) || (filter === 'done' && done === 0);
  return (
    <main className="flex flex-col gap-3 px-3.5 pt-3 pb-6">
      <header className="px-1">
        <h1 className="text-2xl font-bold text-text">{h.title}</h1>
        {p.groupName && <p className="text-sm text-text-muted">{p.groupName}</p>}
      </header>
      <PrimaryButton onClick={p.onNew}>
        <span className="flex items-center justify-center gap-2">
          <Plus className="size-5" aria-hidden />
          {h.new}
        </span>
      </PrimaryButton>
      {p.tests.length === 0 ? (
        <Hint title={h.empty} text={h.emptyHint} />
      ) : (
        <>
          <Segmented
            label={h.filter}
            value={filter}
            onChange={setFilter}
            options={[
              { value: 'all', label: h.all },
              { value: 'open', label: h.open.replace('{n}', String(open)) },
              { value: 'done', label: h.done.replace('{n}', String(done)) },
            ]}
          />
          {empty ? <Hint title={h.emptyFilter} /> : <Lists {...p} filter={filter} />}
        </>
      )}
      <OtherWays onWriteQuestions={p.onWriteQuestions} onPaperScores={p.onPaperScores} />
    </main>
  );
}

/** «Bugun»dagi «Testlar»: hozir ishlanayotganlar va «Yangi test» (T-535). */
export function TodayTestsSection(p: {
  tests: readonly TeacherTestItem[];
  onOpen: (x: TeacherTestItem) => void;
  onNew: () => void;
}) {
  return (
    <Section title={h.title}>
      {p.tests.map((x) => (
        <ListItem
          key={x.id}
          before={icon('text-success')}
          title={x.title}
          subtitle={submittedText(x)}
          chevron
          onClick={() => p.onOpen(x)}
        />
      ))}
      <ListItem
        before={<Plus className="size-5 text-link" aria-hidden />}
        title={action(h.new)}
        onClick={p.onNew}
      />
    </Section>
  );
}

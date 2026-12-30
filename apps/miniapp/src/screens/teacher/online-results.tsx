import type { TestAnalysisView, TestResultItem } from '@lg/contracts';
import { miniappMessages as t, scoreText } from '@lg/i18n';
import { Avatar, BarRow, ListItem, RowButton, Section, Skeleton } from '@lg/ui-tg';
import { ranksOf } from '../../data/rank.js';
import { decimalText, pctText, testBar } from '../../data/results-format.js';

const m = t.onlineTeacher;

export const Note = ({ children }: { children: string }) => (
  <li className="px-3.5 py-4 text-[15px] text-text-muted">{children}</li>
);

/** Oʻrtacha foiz (0,1 gacha); natija yoʻq — `null`. */
export const averageOf = (results: readonly TestResultItem[]): number | null =>
  results.length === 0
    ? null
    : Math.round((results.reduce((a, r) => a + r.percentage, 0) / results.length) * 10) / 10;

interface Props {
  /** `undefined` — yuklanmoqda (yoki `failed`). */
  results: readonly TestResultItem[] | undefined;
  failed: boolean;
  onRetry: () => void;
  title?: string;
}

/** «Topshirganlar» (F-07, T-555): oʻrni, ismi, bali va foizi — yuqoridan pastga. */
export function OnlineResults({ results, failed, onRetry, title = m.resultsTitle }: Props) {
  const rows = [...(results ?? [])].sort((a, b) => b.percentage - a.percentage);
  const ranks = ranksOf(rows.map((r) => r.percentage));
  return (
    <Section title={title}>
      {failed && (
        <ListItem
          title={m.resultsFailed}
          after={
            <RowButton tone="soft" onClick={onRetry}>
              {t.states.retry}
            </RowButton>
          }
        />
      )}
      {!failed && !results && (
        <li role="status" aria-label={t.states.loading} className="flex flex-col gap-2 p-3.5">
          <Skeleton className="h-10 w-full bg-surface" />
          <Skeleton className="h-10 w-full bg-surface" />
        </li>
      )}
      {results?.length === 0 && <Note>{m.nobodyDone}</Note>}
      {rows.map((r, i) => (
        <ListItem
          key={r.id}
          before={
            <span className="flex items-center gap-2.5">
              <span className="min-w-5 text-center text-[15px] tabular-nums">{ranks[i]}</span>
              <Avatar name={r.studentName ?? '—'} size="sm" />
            </span>
          }
          title={r.studentName ?? '—'}
          subtitle={m.resultRow.replace('{score}', scoreText(r.score))}
          after={<b className="text-[17px] text-text tabular-nums">{pctText(r.percentage)}</b>}
        />
      ))}
    </Section>
  );
}

type Question = TestAnalysisView['questions'][number];

/** Bitta savol: necha foiz toʻgʻri topgani; javobsizlar boʻlsa — ostida. */
export const QuestionBar = ({ q }: { q: Question }) => (
  <BarRow
    title={m.questionRow.replace('{q}', String(q.q))}
    value={pctText(q.correctPct)}
    percent={q.correctPct}
    tone={testBar(q.correctPct)}
    hint={q.void ? m.voided : q.blankPct > 0 && m.blankPct.replace('{n}', decimalText(q.blankPct))}
  />
);

export function Hardest({ analysis }: { analysis: TestAnalysisView }) {
  const byQ = new Map(analysis.questions.map((q) => [q.q, q]));
  const rows = analysis.attempts ? analysis.hardest.flatMap((q) => byQ.get(q) ?? []) : [];
  if (rows.length === 0) return null;
  return (
    <Section title={m.hardest} note={m.correctNote}>
      {rows.map((q) => (
        <QuestionBar key={q.q} q={q} />
      ))}
    </Section>
  );
}

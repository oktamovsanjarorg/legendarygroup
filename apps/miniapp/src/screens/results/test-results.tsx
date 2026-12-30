import type { TestResultsResponse } from '@lg/contracts';
import { formatYmd, resultsMessages as t, scoreText } from '@lg/i18n';
import { Avatar, ListItem, RowButton, Section } from '@lg/ui-tg';
import { fill, pctText } from '../../data/results-format.js';
import { EmptyRow, Screen } from '../staff/form-kit.js';
import { type FileProps, SendFile } from './kit.js';

const u = t.ui;

export interface TestViewProps {
  data: TestResultsResponse;
  file: FileProps;
  onStudent: (id: string) => void;
  /** Ball kiritish sahifasi (qogʻoz test, bitta guruh); yoʻq boʻlsa — tugma chiqmaydi. */
  onScore?: (() => void) | undefined;
}

function Hero({ data }: { data: TestResultsResponse }) {
  const { count, avgPct } = data.stats;
  return (
    <dl className="grid grid-cols-2 divide-x divide-primary-text/25 rounded-[20px] bg-primary py-4 text-primary-text">
      <div className="flex min-w-0 flex-col-reverse px-4">
        <dt className="text-sm text-primary-text/90">{u.averageResult}</dt>
        <dd className="text-2xl font-bold tabular-nums">{pctText(avgPct)}</dd>
      </div>
      <div className="flex min-w-0 flex-col-reverse px-4">
        <dt className="text-sm text-primary-text/90">{u.wrotePeople}</dt>
        <dd className="text-2xl font-bold tabular-nums">{`${count}/${count + data.missing.length}`}</dd>
      </div>
    </dl>
  );
}

/** Test natijalari (T-214): oʻrtacha, oʻrinlar, yozmaganlar. */
export function TestResultsView(p: TestViewProps) {
  const { test, rows, missing } = p.data;
  return (
    <Screen
      title={test.title}
      subtitle={t.subtitle.test
        .replace('{group}', test.groupName)
        .replace('{date}', formatYmd(test.date))
        .replace('{max}', String(test.maxScore))}
    >
      <Hero data={p.data} />
      <Section title={t.sheets.results}>
        {rows.length === 0 && <EmptyRow text={u.empty} />}
        {rows.map((r) => (
          <ListItem
            key={r.studentId}
            before={
              <span className="flex items-center gap-2.5">
                <span className="w-5 text-center font-semibold text-text-muted tabular-nums">
                  {r.rank}
                </span>
                <Avatar name={r.fullName} />
              </span>
            }
            title={r.fullName}
            subtitle={fill(u.scoreBall, { s: scoreText(r.score) })}
            after={<span className="font-bold text-text tabular-nums">{pctText(r.pct)}</span>}
            onClick={() => p.onStudent(r.studentId)}
          />
        ))}
      </Section>
      {missing.length > 0 && (
        <Section title={t.sheets.missing}>
          {missing.map((m) => (
            <ListItem
              key={m.studentId}
              before={<Avatar name={m.fullName} />}
              title={m.fullName}
              after={
                p.onScore && (
                  <RowButton tone="soft" onClick={p.onScore}>
                    {u.giveScore}
                  </RowButton>
                )
              }
              onClick={p.onScore ? undefined : () => p.onStudent(m.studentId)}
            />
          ))}
        </Section>
      )}
      <SendFile {...p.file} />
    </Screen>
  );
}

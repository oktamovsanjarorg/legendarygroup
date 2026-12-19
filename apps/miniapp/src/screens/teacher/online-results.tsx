import type { TestResultItem } from '@lg/contracts';
import { miniappMessages as t } from '@lg/i18n';
import { ListItem, Section } from '@lg/ui-tg';

const m = t.questionTest;

/** F-07: guruh bo'yicha natijalar — o'quvchi, foiz (yuqoridan pastga) va o'rtacha. */
export function OnlineResults({ results }: { results: readonly TestResultItem[] }) {
  const rows = [...results].sort((a, b) => b.percentage - a.percentage);
  const avg = rows.length
    ? Math.round(rows.reduce((a, r) => a + r.percentage, 0) / rows.length)
    : 0;
  return (
    <Section title={m.resultsTitle}>
      {rows.length === 0 ? (
        <p className="px-4 py-3 text-sm text-text-muted">{m.resultsEmpty}</p>
      ) : (
        <>
          <p className="px-4 py-2 text-sm text-text-muted">
            {m.resultsAverage.replace('{n}', String(avg)).replace('{k}', String(rows.length))}
          </p>
          {rows.map((r) => (
            <ListItem
              key={r.id}
              title={r.studentName ?? '—'}
              subtitle={m.resultRow.replace('{score}', String(r.score))}
              after={
                <span className="font-semibold text-text tabular-nums">
                  {Math.round(r.percentage)}%
                </span>
              }
            />
          ))}
        </>
      )}
    </Section>
  );
}

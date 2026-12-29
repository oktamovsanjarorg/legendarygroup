import { formatMoney, miniappMessages as t } from '@lg/i18n';
import { BarRow, barTone, MoneyText, Section, SectionTitle, Segmented, Skeleton } from '@lg/ui-tg';
import { SPLITS, type Split, type SplitRow } from '../../data/revenue-split.js';
import { EmptyRow } from './form-kit.js';

const c = t.revenueSplit;

/** Eng katta qator — toʻla chiziq, qolganlari unga nisbatan. */
const share = (x: SplitRow, max: bigint) => (max > 0n ? Number((x.month * 100n) / max) : 0);

/** «Bugun» bloki (T-521): shu oy tushumi joy, fan, ustoz yoki guruh kesimida; ostida — bugungisi. */
export function RevenueSplitCard(p: {
  split: Split;
  rows: readonly SplitRow[] | undefined;
  /** Birinchi yuklanish — boʻsh joy oʻrnida skelet. */
  loading?: boolean;
  onSplit: (s: Split) => void;
  onMore: () => void;
}) {
  const max = (p.rows ?? []).reduce((m, x) => (x.month > m ? x.month : m), 0n);
  return (
    <section className="flex flex-col gap-2">
      <SectionTitle action={{ label: c.more, onClick: p.onMore }}>{c.title}</SectionTitle>
      <Segmented<Split>
        label={t.staffReports.groupBy}
        value={p.split}
        options={SPLITS.map((value) => ({ value, label: t.staffReports.by[value] }))}
        onChange={p.onSplit}
      />
      {p.loading && <Skeleton className="h-40 w-full" />}
      {p.rows && (
        <Section>
          {p.rows.length === 0 && <EmptyRow text={c.empty} />}
          {p.rows.map((x, i) => (
            <BarRow
              key={x.id}
              title={x.title}
              value={<MoneyText amount={x.month} />}
              percent={share(x, max)}
              tone={barTone(i)}
              note={x.today === 0n ? undefined : c.today.replace('{sum}', formatMoney(x.today))}
            />
          ))}
        </Section>
      )}
    </section>
  );
}

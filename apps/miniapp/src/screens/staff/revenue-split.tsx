import { formatMoney, miniappMessages as t } from '@lg/i18n';
import { ListItem, MoneyText, Section, Segmented } from '@lg/ui-tg';
import { SPLITS, type Split, type SplitRow } from '../../data/revenue-split.js';
import { EmptyRow } from './form-kit.js';

const c = t.revenueSplit;

/** «Bugun» bloki (T-521): shu oy tushumi joy, fan, ustoz yoki guruh kesimida; ostida — bugungisi. */
export function RevenueSplitCard(p: {
  split: Split;
  rows: readonly SplitRow[] | undefined;
  onSplit: (s: Split) => void;
  onMore: () => void;
}) {
  return (
    <div className="flex flex-col gap-2">
      <h2 className="px-4 pt-2 text-sm uppercase tracking-wide text-text-muted desk:px-0">
        {c.title}
      </h2>
      <Segmented<Split>
        label={t.staffReports.groupBy}
        value={p.split}
        options={SPLITS.map((value) => ({ value, label: t.staffReports.by[value] }))}
        onChange={p.onSplit}
      />
      <Section>
        {p.rows?.length === 0 && <EmptyRow text={c.empty} />}
        {p.rows?.map((x) => (
          <ListItem
            key={x.id}
            title={x.title}
            subtitle={x.today === 0n ? c.noneToday : c.today.replace('{sum}', formatMoney(x.today))}
            after={<MoneyText amount={x.month} />}
          />
        ))}
        <ListItem title={<span className="text-link">{c.more}</span>} chevron onClick={p.onMore} />
      </Section>
    </div>
  );
}

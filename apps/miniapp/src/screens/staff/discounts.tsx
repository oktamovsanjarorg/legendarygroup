import type { DiscountListItem } from '@lg/contracts';
import { scoreText, miniappMessages as t } from '@lg/i18n';
import { Avatar, ListItem, Section } from '@lg/ui-tg';
import { useDeskList } from '../../desk/pane.js';
import { DiscountsDesk } from './discounts-desk.js';
import { EmptyRow, Screen } from './form-kit.js';

const c = t.staffDiscounts;

/** MS-17 Chegirmalar (T-141, BR-18): kimga qancha berilgan — sabab va kim bergani. */
export function DiscountsView(p: Props) {
  return useDeskList() ? <DiscountsDesk {...p} /> : <DiscountsList {...p} />;
}

interface Props {
  items: readonly DiscountListItem[];
  onOpen: (d: DiscountListItem) => void;
}

function DiscountsList(p: Props) {
  return (
    <Screen narrow title={c.title} subtitle={c.subtitle}>
      <Section footer={c.footer}>
        {p.items.length === 0 && <EmptyRow text={c.empty} />}
        {p.items.map((d) => (
          <ListItem
            key={d.enrollmentId}
            before={<Avatar name={d.student} />}
            title={d.student}
            subtitle={[d.group, d.reason, d.by && c.by.replace('{name}', d.by)]
              .filter(Boolean)
              .join(' · ')}
            after={
              <span className="text-base font-bold text-text tabular-nums">{`${scoreText(d.percent)}%`}</span>
            }
            onClick={() => p.onOpen(d)}
          />
        ))}
      </Section>
    </Screen>
  );
}

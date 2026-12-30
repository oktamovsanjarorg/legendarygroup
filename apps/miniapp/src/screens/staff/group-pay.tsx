import { Users } from 'lucide-react';
import { formatMoney, formatMonthList, miniappMessages as t } from '@lg/i18n';
import {
  FilterBar,
  FilterSelect,
  HeroCard,
  ListItem,
  Pills,
  SearchField,
  Section,
  StatusChip,
  useWide,
} from '@lg/ui-tg';
import { untilText } from '../../data/day-text.js';
import type { GroupPay, GroupPayRow } from '../../data/group-pay.js';
import { EmptyRow, Pair } from './form-kit.js';
import { MonthHead } from './month-head.js';
import { PersonRow, SoftButton } from './person-row.js';
import type { StudentHit } from './search.js';

const g = t.groupPay;
const plain = (v: bigint) => formatMoney(v, { withCurrency: false });
const count = (text: string, n: number) => text.replace('{n}', String(n));

export interface GroupPayViewProps {
  groups: readonly { id: string; name: string }[];
  groupId: string | null;
  onGroup: (id: string) => void;
  period: string;
  today: string;
  onStep: (step: -1 | 1) => void;
  data: GroupPay | null;
  query: string;
  /** Qidiruv natijasi; `null` — qidirilmayapti (guruh roʻyxati koʻrinadi). */
  found: readonly StudentHit[] | null;
  /** Qidiruvda yana natija bor. */
  onMore?: (() => void) | undefined;
  onQuery: (q: string) => void;
  onPay: (who: { id: string; name: string }) => void;
  /** Toʻlagan yoki hisobi yoʻq oʻquvchi: muddat, toʻlovlari, oldindan toʻlov. */
  onPaid: (who: { id: string; name: string }) => void;
  onAhead: (who: { id: string; name: string }) => void;
}

const who = (r: GroupPayRow) => ({ id: r.studentId, name: r.name });

/** Nega toʻlamagan: qaysi oylar (T-530), qisman toʻlagani yoki necha kun oʻtgani; boshqa guruh qarzi. */
function reason(r: GroupPayRow, period: string): string {
  const main =
    r.olderDebt > 0n
      ? g.debtMonths.replace('{months}', formatMonthList(r.debtPeriods, period))
      : r.status === 'partial'
        ? g.partly.replace('{amount}', plain(r.paid))
        : r.overdueDays > 0 && count(g.days, r.overdueDays);
  const other = r.otherDebt > 0n && g.otherDebt.replace('{amount}', plain(r.otherDebt));
  return [main, other].filter(Boolean).join(', ');
}

function UnpaidRow({ r, p }: { r: GroupPayRow; p: GroupPayViewProps }) {
  return (
    <PersonRow
      name={r.name}
      subtitle={reason(r, p.period)}
      tone="warning"
      onOpen={() => p.onPay(who(r))}
      end={
        <>
          <span className="text-base font-bold text-danger tabular-nums">{plain(r.toClose)}</span>
          <SoftButton label={g.pay} aria={`${g.pay}: ${r.name}`} onClick={() => p.onPay(who(r))} />
        </>
      }
    />
  );
}

/** Avans — hozirgi holat: faqat joriy oyda koʻrsatiladi (T-240). */
const advanceText = (r: GroupPayRow, p: GroupPayViewProps) =>
  p.period === p.today.slice(0, 7) &&
  r.advance > 0n &&
  g.advance.replace('{amount}', plain(r.advance));

function PaidRow({ r, p }: { r: GroupPayRow; p: GroupPayViewProps }) {
  const line = [r.paidUntil && untilText(r.paidUntil, p.today), advanceText(r, p)];
  return (
    <PersonRow
      name={r.name}
      subtitle={line.filter(Boolean).join(' · ')}
      onOpen={() => p.onPaid(who(r))}
      end={<StatusChip tone="success">{plain(r.paid)}</StatusChip>}
    />
  );
}

function NoBillRow({ r, p }: { r: GroupPayRow; p: GroupPayViewProps }) {
  const now = p.period === p.today.slice(0, 7);
  return (
    <PersonRow
      name={r.name}
      subtitle={advanceText(r, p)}
      onOpen={() => p.onPaid(who(r))}
      end={
        now && (
          <SoftButton
            label={g.payAny}
            aria={`${g.payAny}: ${r.name}`}
            onClick={() => p.onAhead(who(r))}
          />
        )
      }
    />
  );
}

/** Kompyuterda toʻlamaganlar chapda, toʻlaganlar oʻngda. */
function GroupList({ d, p }: { d: GroupPay; p: GroupPayViewProps }) {
  const empty = d.unpaid.length + d.paid.length + d.noBill.length === 0;
  return (
    <Pair
      tight
      left={
        <>
          <HeroCard
            cells={[
              { key: 'sum', value: plain(d.collected), label: g.collected },
              { key: 'n', value: `${d.paidCount}/${d.billedCount}`, label: g.paidOf },
            ]}
          />
          {empty && (
            <Section>
              <EmptyRow text={g.empty} />
            </Section>
          )}
          {d.unpaid.length > 0 && (
            <Section title={count(g.unpaid, d.unpaid.length)}>
              {d.unpaid.map((r) => (
                <UnpaidRow key={r.studentId} r={r} p={p} />
              ))}
            </Section>
          )}
        </>
      }
      right={
        <>
          {d.paid.length > 0 && (
            <Section title={count(g.paid, d.paid.length)}>
              {d.paid.map((r) => (
                <PaidRow key={r.studentId} r={r} p={p} />
              ))}
            </Section>
          )}
          {d.noBill.length > 0 && (
            <Section title={count(g.noBill, d.noBill.length)}>
              {d.noBill.map((r) => (
                <NoBillRow key={r.studentId} r={r} p={p} />
              ))}
            </Section>
          )}
        </>
      }
    />
  );
}

/** Qidiruv: markazdagi hamma oʻquvchi; qarzi borida «Toʻladi», yoʻgʻida — muddat va toʻlovlari. */
const Found = ({ items, p }: { items: readonly StudentHit[]; p: GroupPayViewProps }) => (
  <Section title={g.found}>
    {items.length === 0 && <EmptyRow text={g.notFound} />}
    {items.map((s) => (
      <PersonRow
        key={s.id}
        name={s.name}
        subtitle={[s.code, ...s.groups].join(' · ')}
        onOpen={() => (s.debt > 0n ? p.onPay(s) : p.onPaid(s))}
        end={
          s.debt > 0n ? (
            <>
              <span className="text-base font-bold text-danger tabular-nums">{plain(s.debt)}</span>
              <SoftButton label={g.pay} aria={`${g.pay}: ${s.name}`} onClick={() => p.onPay(s)} />
            </>
          ) : undefined
        }
      />
    ))}
    {p.onMore && <ListItem title={t.staffKit.more} onClick={p.onMore} />}
  </Section>
);

/** Telefonda — chiplar; kompyuterda koʻp guruh kesilib qolmasligi uchun bitta roʻyxat. */
function GroupPick({ p }: { p: GroupPayViewProps }) {
  const options = p.groups.map((x) => ({ value: x.id, label: x.name }));
  if (useWide())
    return (
      <span className="self-start [&>label]:h-11 [&>label]:text-[15px]">
        <FilterSelect
          label={g.group}
          icon={Users}
          value={p.groupId ?? ''}
          defaultValue=""
          options={options}
          onChange={p.onGroup}
        />
      </span>
    );
  return (
    <FilterBar label={g.group}>
      <Pills label={g.group} value={p.groupId ?? ''} options={options} onChange={p.onGroup} />
    </FilterBar>
  );
}

/**
 * T-560 Toʻlovlar (T-225 asosida): oy va guruh → kim toʻlagan, kim qarzdor. «Toʻladi» ham, ism ham
 * bir xil toʻlov oynasini ochadi; toʻlagan oʻquvchida — qaysi kungacha toʻlangani.
 */
export function GroupPayView(p: GroupPayViewProps) {
  return (
    <main className="flex flex-col gap-3 px-3.5 pt-3 pb-6">
      <MonthHead
        title={g.title}
        period={p.period}
        current={p.today.slice(0, 7)}
        onStep={p.onStep}
      />
      <div className="desk:w-full desk:max-w-md">
        <SearchField
          value={p.query}
          placeholder={g.search}
          clearLabel={t.debtors.clear}
          onChange={p.onQuery}
        />
      </div>
      {p.found ? (
        <div className="desk:max-w-2xl">
          <Found items={p.found} p={p} />
        </div>
      ) : (
        <>
          <GroupPick p={p} />
          {p.data && <GroupList d={p.data} p={p} />}
        </>
      )}
    </main>
  );
}

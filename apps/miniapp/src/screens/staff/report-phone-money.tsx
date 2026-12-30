import { capitalize, formatMoney, miniappMessages as t, monthName, monthShort } from '@lg/i18n';
import { BarRow, barTone, HeroCard, Section, SectionTitle, ToneIcon, ListItem } from '@lg/ui-tg';
import { UserRoundSearch } from 'lucide-react';
import { millions, type PhoneReport, type TrendMonth, versus } from '../../data/report-phone.js';
import { EmptyRow } from './form-kit.js';

const c = t.staffReports.phone;
const plain = (v: bigint) => formatMoney(v, { withCurrency: false });
const share = (x: bigint, max: bigint) => (max > 0n && x > 0n ? Number((x * 100n) / max) : 0);

type Of<K extends PhoneReport['kind']> = Extract<PhoneReport, { kind: K }>;

/** Oldingi oyga nisbatan foiz; oldingisi boʻsh boʻlsa — katak yoʻq. */
function change(trend: readonly TrendMonth[] | undefined) {
  const [prev, last] = trend?.slice(-2) ?? [];
  if (!prev || !last || prev.total <= 0n) return null;
  const pct = Number(((last.total - prev.total) * 100n) / prev.total);
  const value = `${pct > 0 ? '+' : pct < 0 ? '−' : ''}${Math.abs(pct)}%`;
  return { key: 'change', value, label: versus(prev.period) };
}

/** Uch oyning ustunlari, millionda. */
function Months({ trend }: { trend: readonly TrendMonth[] }) {
  const max = trend.reduce((m, x) => (x.total > m ? x.total : m), 0n);
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between gap-3">
        <SectionTitle>{c.months}</SectionTitle>
        <span className="px-1 text-[13.5px] text-text-muted">{c.mlnUnit}</span>
      </div>
      <Section>
        <li className="flex items-end justify-around gap-3 px-3.5 pt-3 pb-2">
          {trend.map((x) => (
            <span key={x.period} className="flex w-full max-w-24 flex-col items-center gap-1">
              <span className="text-[15px] font-bold tabular-nums">{millions(x.total)}</span>
              <span
                aria-hidden
                className="w-full rounded-t-[9px] bg-primary"
                style={{ height: `${Math.max(4, share(x.total, max) * 0.9)}px` }}
              />
              <span className="text-[13.5px] text-text-muted">
                {capitalize(monthShort(x.period))}
              </span>
            </span>
          ))}
        </li>
      </Section>
    </div>
  );
}

export function RevenueHero(p: {
  data: Of<'revenue'>;
  today: boolean;
  trend: readonly TrendMonth[] | undefined;
}) {
  const delta = p.today ? null : change(p.trend);
  return (
    <>
      <HeroCard
        cells={[
          {
            key: 'total',
            value: plain(p.data.total),
            label: p.today ? c.gotToday : c.got,
            note: c.paid.replace('{n}', String(p.data.payments)),
          },
          ...(delta ? [delta] : []),
        ]}
      />
      {!p.today && p.trend && <Months trend={p.trend} />}
    </>
  );
}

export function RevenueRows({ data, empty }: { data: Of<'revenue'>; empty: string }) {
  const max = data.rows.reduce((m, x) => (x.amount > m ? x.amount : m), 0n);
  return (
    <Section>
      {data.rows.length === 0 && <EmptyRow text={empty} />}
      {data.rows.map((x, i) => (
        <BarRow
          key={x.id}
          title={x.title}
          value={plain(x.amount)}
          percent={share(x.amount, max)}
          tone={barTone(i)}
        />
      ))}
    </Section>
  );
}

const sources: Record<string, string> = t.leads.sources;

function reached(s: Of<'leads'>['sources'][number]): string {
  if (s.wonCount > 0) return c.wonRow.replace('{n}', String(s.wonCount));
  if (s.trialCount > 0) return c.trialRow;
  return s.contactedCount > 0 ? c.talked : c.notTalked;
}

export function LeadsBody({ data, empty }: { data: Of<'leads'>; empty: string }) {
  const sum = (k: 'contactedCount' | 'trialCount') => data.sources.reduce((a, s) => a + s[k], 0);
  const stages = [
    ['new', data.total],
    ['contacted', sum('contactedCount')],
    ['trial', sum('trialCount')],
    ['won', data.won],
  ] as const;
  return (
    <>
      <HeroCard
        cells={[
          { key: 'n', value: String(data.total), label: c.interested },
          { key: 'won', value: String(data.won), label: c.enrolled },
        ]}
      />
      <Section title={c.from}>
        {data.sources.length === 0 && <EmptyRow text={empty} />}
        {data.sources.map((s, i) => (
          <ListItem
            key={s.source}
            before={<ToneIcon icon={UserRoundSearch} tone={barTone(i)} />}
            title={sources[s.source] ?? s.source}
            subtitle={reached(s)}
            after={<span className="font-bold tabular-nums">{s.totalLeads}</span>}
          />
        ))}
      </Section>
      <Section title={c.stopped}>
        {stages.map(([key, n], i) => (
          <BarRow
            key={key}
            title={c.stages[key]}
            value={String(n)}
            percent={data.total > 0 ? Math.round((n * 100) / data.total) : 0}
            tone={barTone(i)}
          />
        ))}
      </Section>
    </>
  );
}

/** «Oktabr» — qator boshida. */
export const monthTitle = (period: string) => capitalize(monthName(period));

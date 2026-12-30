import type { BacktestReportResponse, RevenueForecastResponse } from '@lg/contracts';
import { miniappMessages as t, monthName } from '@lg/i18n';
import { HeroCard, InlineButton, ListItem, Section, StatusChip, ToneIcon } from '@lg/ui-tg';
import { CalendarDays, Check } from 'lucide-react';
import { useState } from 'react';
import { millions } from '../../data/report-phone.js';
import { pct } from '../../data/staff-reports.js';
import { churnReasons, type Forecasts } from '../../data/staff-forecasts.js';
import { Screen } from './form-kit.js';
import { ForecastsDeskView } from './forecasts-desk.js';
import { monthTitle } from './report-phone-money.js';

const c = t.staffForecasts;
const fill = (text: string, v: Record<string, string | number>) =>
  Object.entries(v).reduce((a, [k, x]) => a.replace(`{${k}}`, String(x)), text);
const mln = (v: string) => fill(c.short, { n: millions(BigInt(v)) });

/** «23 dan 26 milliongacha»: pastkisi pastga, yuqorisi yuqoriga yaxlitlanadi. */
const rangeText = (lower: string, upper: string) =>
  fill(c.rangeMln, {
    a: String(BigInt(lower) / 1_000_000n),
    b: String((BigInt(upper) + 999_999n) / 1_000_000n),
  });

function Hero({ revenue, students }: { revenue: RevenueForecastResponse; students: number }) {
  const [next] = revenue.items;
  if (!next) return null;
  return (
    <HeroCard
      cells={[
        {
          key: 'sum',
          value: fill(c.approx, { n: millions(BigInt(next.expected)) }),
          label: fill(c.heroMonth, { m: monthName(next.month) }),
        },
        { key: 'n', value: String(students), label: c.ofStudents },
      ]}
    />
  );
}

const Months = ({ revenue }: { revenue: RevenueForecastResponse }) => (
  <Section title={c.next}>
    {revenue.items.map((i) => (
      <ListItem
        key={i.month}
        before={<ToneIcon icon={CalendarDays} tone="blue" />}
        title={monthTitle(i.month)}
        subtitle={rangeText(i.lowerBound, i.upperBound)}
        after={<span className="font-bold tabular-nums">{mln(i.expected)}</span>}
      />
    ))}
  </Section>
);

/** «Noyabrda 23,9 mln degan edik, 22,5 mln tushdi.» */
function Backtest({ b }: { b: BacktestReportResponse }) {
  const said = fill(c.said, {
    m: monthTitle(b.period),
    a: millions(BigInt(b.predictedRevenue)),
    b: millions(BigInt(b.actualRevenue)),
  });
  const churned = b.predictedChurnCount > 0 || b.actualChurnCount > 0;
  const churn = fill(c.saidChurn, { a: b.predictedChurnCount, b: b.actualChurnCount });
  return (
    <p className="px-1 text-[13.5px] text-text-muted">{churned ? `${said} ${churn}` : said}</p>
  );
}

function Churn({ data, onStudent }: { data: Forecasts['churn']; onStudent: (id: string) => void }) {
  const [all, setAll] = useState(false);
  const shown = all ? data.items : data.items.filter((i) => i.isAtRisk);
  return (
    <div className="flex flex-col gap-1">
      <Section title={c.risk}>
        {shown.length === 0 && (
          <ListItem
            before={<ToneIcon icon={Check} tone="green" />}
            title={c.none}
            subtitle={c.noneHint}
          />
        )}
        {shown.map((i) => (
          <ListItem
            key={i.studentId}
            title={i.studentName}
            subtitle={[i.groupName, churnReasons(i.factors)].filter(Boolean).join(' · ')}
            after={
              <StatusChip tone={i.isAtRisk ? 'danger' : 'muted'}>
                {c.score.replace('{n}', String(i.churnScore))}
              </StatusChip>
            }
            onClick={() => onStudent(i.studentId)}
          />
        ))}
      </Section>
      {data.items.length > data.atRiskCount && (
        <InlineButton onClick={() => setAll(!all)}>{all ? c.onlyRisk : c.all}</InlineButton>
      )}
    </div>
  );
}

/** MS-30 Prognozlar (T-159, FR-DASH-3, BR-36): tushum oralig'i, xavfli o'quvchilar «nega» bilan. */
export function ForecastsView(p: {
  data: Forecasts;
  onStudent: (id: string) => void;
  /** Kompyuterda — ustunli jadvallar. */
  desk?: boolean;
}) {
  return p.desk ? <ForecastsDeskView {...p} /> : <ForecastsList {...p} />;
}

function ForecastsList(p: { data: Forecasts; onStudent: (id: string) => void }) {
  const { revenue, backtest, churn, occupancy } = p.data;
  return (
    <Screen title={c.title}>
      {revenue && (
        <>
          <Hero revenue={revenue} students={churn.totalStudents} />
          <Months revenue={revenue} />
        </>
      )}
      <Churn data={churn} onStudent={p.onStudent} />
      {backtest && (backtest.predictedRevenue !== '0' || backtest.actualRevenue !== '0') && (
        <Backtest b={backtest} />
      )}
      <Section title={c.occupancy}>
        {occupancy.items.map((g) => (
          <ListItem
            key={g.groupId}
            title={g.groupName}
            subtitle={[
              c.occupancyRow
                .replace('{a}', String(g.currentActive))
                .replace('{b}', String(g.capacity)),
              g.projectedChurn > 0 && c.occupancyRisk.replace('{n}', String(g.projectedChurn)),
            ]
              .filter(Boolean)
              .join(' · ')}
            after={pct(g.occupancyRateBp)}
          />
        ))}
      </Section>
    </Screen>
  );
}

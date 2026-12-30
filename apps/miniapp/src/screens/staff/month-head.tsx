import { capitalize, miniappMessages as t, monthName } from '@lg/i18n';
import { MonthSwitch } from '@lg/ui-tg';

/** `Dekabr`; joriy yildan boshqasi — `Dekabr 2025`. */
export const monthLabel = (period: string, current: string) => {
  const name = capitalize(monthName(period));
  return period.slice(0, 4) === current.slice(0, 4) ? name : `${name} ${period.slice(0, 4)}`;
};

/** Oy almashtirgich (sarlavha yonida); joriy oydan keyingisi yoʻq. */
export const PeriodSwitch = (p: {
  period: string;
  current: string;
  onStep: (step: -1 | 1) => void;
}) => (
  <MonthSwitch
    label={monthLabel(p.period, p.current)}
    prevLabel={t.staffKit.prevMonth}
    nextLabel={t.staffKit.nextMonth}
    nextDisabled={p.period >= p.current}
    onStep={p.onStep}
  />
);

/** Sahifa sarlavhasi va yonida oy almashtirgich (T-560); joriy oydan keyingisi yoʻq. */
export const MonthHead = (p: {
  title: string;
  period: string;
  current: string;
  onStep: (step: -1 | 1) => void;
}) => (
  <header className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
    <h1 className="px-1 text-2xl font-bold text-text">{p.title}</h1>
    <PeriodSwitch period={p.period} current={p.current} onStep={p.onStep} />
  </header>
);

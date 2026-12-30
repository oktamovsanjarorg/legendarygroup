import {
  type BacktestReportResponse,
  type ChurnRiskResponse,
  type GroupOccupancyResponse,
  type RevenueForecastResponse,
} from '@lg/contracts';
import { formatMoney, miniappMessages as t } from '@lg/i18n';
import { useQuery } from '@tanstack/react-query';
import { useApi } from './deps.js';

const fill = (text: string, v: Record<string, string>): string =>
  Object.entries(v).reduce((s, [k, x]) => s.replace(`{${k}}`, x), text);

export interface Forecasts {
  /** `finance.view` yo'q — `null`. */
  revenue: RevenueForecastResponse | null;
  backtest: BacktestReportResponse | null;
  churn: ChurnRiskResponse;
  occupancy: GroupOccupancyResponse;
}

export function useForecasts(finance: boolean) {
  const api = useApi();
  return useQuery({
    queryKey: ['staff', 'forecasts', finance],
    queryFn: async (): Promise<Forecasts> => {
      const [revenue, backtest, churn, occupancy] = await Promise.all([
        finance ? api.request<RevenueForecastResponse>('/forecasts/revenue') : null,
        finance ? api.request<BacktestReportResponse>('/forecasts/backtest') : null,
        api.request<ChurnRiskResponse>('/forecasts/churn'),
        api.request<GroupOccupancyResponse>('/forecasts/occupancy'),
      ]);
      return { revenue, backtest, churn, occupancy };
    },
  });
}

/** Ball bergan sabablar («nega»), kuchlisidan. */
export const churnReasons = (factors: ChurnRiskResponse['items'][number]['factors']): string =>
  factors
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .map((x) => x.reason)
    .join(' · ');

export const moneyRange = (from: string, to: string): string =>
  fill(t.staffForecasts.range, {
    from: formatMoney(BigInt(from), { withCurrency: false }),
    to: formatMoney(BigInt(to)),
  });

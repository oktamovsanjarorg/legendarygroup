import type { PaymentPreview } from '@lg/contracts';
import { capitalize, formatMoney, miniappMessages as t, monthName } from '@lg/i18n';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useApi } from './deps.js';

const r = t.review;

/** «Dekabr toʻlangan boʻladi», qisman yopilsa — qoladigani; hisob serverniki (BR-12). */
export function afterText(p: PaymentPreview): string {
  const closed = p.parts.filter((x) => x.closes).map((x) => monthName(x.period));
  const partial = p.parts.find((x) => !x.closes);
  const month = p.coverage.months.find((m) => m.period === partial?.period);
  const advance = BigInt(p.advance);
  return [
    closed.length > 0 && capitalize(r.afterClosed.replace('{months}', closed.join(', '))),
    partial &&
      month &&
      capitalize(
        r.afterPart
          .replace('{month}', monthName(partial.period))
          .replace('{sum}', formatMoney(BigInt(month.left) - BigInt(partial.amount))),
      ),
    advance > 0n && r.afterAdvance.replace('{sum}', formatMoney(advance)),
  ]
    .filter(Boolean)
    .join('. ');
}

export function useReviewAfter(studentId: string, amount: bigint) {
  const api = useApi();
  const q = new URLSearchParams({ studentId, amount: String(amount) }).toString();
  return useQuery({
    queryKey: ['billing', 'preview', studentId, 'after', String(amount)],
    queryFn: () => api.request<PaymentPreview>(`/billing/payments/preview?${q}`),
    select: afterText,
    placeholderData: keepPreviousData,
    staleTime: 0,
  });
}

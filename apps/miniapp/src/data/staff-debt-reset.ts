import type { DebtWriteOffInput, DebtWriteOffPreview, DebtWriteOffResult } from '@lg/contracts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useApi } from './deps.js';

/** BR-38 (T-194): tanlangan oygacha kechiriladigan qarz (oy almashsa — yangidan yuklanadi). */
export function useDebtResetPreview(throughPeriod: string) {
  const api = useApi();
  return useQuery({
    queryKey: ['staff', 'debt-reset', throughPeriod],
    queryFn: () =>
      api.request<DebtWriteOffPreview>(
        `/billing/debt-write-off/preview?throughPeriod=${throughPeriod}`,
      ),
  });
}

/**
 * Hisobdan chiqarish. `key` — sahifa beradi va server javob bergandan keyingina yangilaydi: aloqa
 * uzilib qayta bosilsa server avvalgi natijani qaytaradi, qarz ikkinchi marta yozilmaydi.
 * Tugagach (409 bo'lsa ham) ko'rib chiqish va qarz ro'yxatlari yangilanadi.
 */
export function useDebtReset(key: string) {
  const api = useApi();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: DebtWriteOffInput) =>
      api.request<DebtWriteOffResult>('/billing/debt-write-off', {
        method: 'POST',
        body,
        headers: { 'idempotency-key': key },
      }),
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: ['staff'] });
      void qc.invalidateQueries({ queryKey: ['billing'] });
    },
  });
}

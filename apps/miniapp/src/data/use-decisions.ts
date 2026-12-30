import type { ImportPreviewResponse } from '@lg/contracts';
import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import type { Decision } from '../screens/teacher/import-review.js';
import { useApi } from './deps.js';
import { rememberedIds } from './import-rows.js';

type Decisions = ReadonlyMap<number, Decision>;

/**
 * Ustozning qator boʻyicha qarorlari. Eslab qolingan qator qayta ochilsa (`ask`), yozuv darhol oʻchiriladi —
 * oʻchmasa, qaror qaytariladi: aks holda «Yoʻq» deyilgan ball baribir yozilib ketardi.
 */
export function useDecisions() {
  const api = useApi();
  const [decisions, setDecisions] = useState<Decisions>(new Map());
  const forget = useMutation({
    mutationFn: (v: { row: number; ids: string[] }) =>
      api.request('/tests/excel/forget', { method: 'POST', body: { ids: v.ids } }),
    onError: (_error, v) =>
      setDecisions((old) => new Map([...old].filter(([row]) => row !== v.row))),
  });
  return {
    decisions,
    decide(preview: ImportPreviewResponse, row: number, decision: Decision) {
      const ids = decision === 'ask' ? rememberedIds(preview, row) : [];
      setDecisions((old) => new Map(old).set(row, decision));
      if (ids.length > 0) forget.mutate({ row, ids });
    },
    reset: () => setDecisions(new Map()),
    forgetting: forget.isPending,
    error: forget.error,
  };
}

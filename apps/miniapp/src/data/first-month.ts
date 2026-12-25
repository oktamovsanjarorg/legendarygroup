import type { FirstMonthQuote } from '@lg/contracts';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useApi } from './deps.js';

export const firstMonthPath = (groupId: string, startDate: string) =>
  `/billing/first-month?groupId=${groupId}&startDate=${startDate}`;

/** Birinchi oy (BR-3): narx va T-532 tanlovi — «Toʻliq oy» yoki «Qolgan darslar». */
export interface FirstMonth {
  quote: FirstMonthQuote | null;
  full: boolean;
  onFull: (full: boolean) => void;
}

/** BR-3 birinchi oy narxi — guruh va kelgan sana tanlangach (T-134); standart — qolgan darslar. */
export function useFirstMonth(groupId: string, startDate: string) {
  const api = useApi();
  const [full, setFull] = useState(false);
  const { data, isLoading, error } = useQuery({
    queryKey: ['staff', 'first-month', groupId, startDate],
    queryFn: () => api.request<FirstMonthQuote>(firstMonthPath(groupId, startDate)),
    enabled: groupId !== '' && /^\d{4}-\d{2}-\d{2}$/.test(startDate),
  });
  const view: FirstMonth = { quote: data ?? null, full, onFull: setFull };
  return {
    view,
    /** Savol hali kelmagan — saqlansa, soʻralmay qolardi. */
    loading: isLoading,
    error,
    /** Serverga: savol koʻrinib turgan va «Toʻliq oy» tanlangan boʻlsa. */
    firstMonthFull: full && data?.askFullMonth === true,
  };
}

/** T-532: bosilgan zahoti — savol kerakmi (soʻrov qabul qilishda keraksiz qadam chiqmasin). */
export function useAskFirstMonth() {
  const api = useApi();
  return useMutation({
    mutationFn: (p: { groupId: string; startDate: string }) =>
      api.request<FirstMonthQuote>(firstMonthPath(p.groupId, p.startDate)),
  });
}

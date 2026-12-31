import type { FreezePreview, TransferPreview } from '@lg/contracts';
import { useQuery } from '@tanstack/react-query';
import { useApi } from './deps.js';

/** Koʻchirish oldidan: serverdagi haqiqiy hisob. */
export function useTransferPreview(enrollmentId: string, toGroupId: string | null, date: string) {
  const api = useApi();
  return useQuery({
    queryKey: ['billing', 'transfer-preview', enrollmentId, toGroupId, date],
    queryFn: () =>
      api.request<TransferPreview>(
        `/billing/transfer-preview?enrollmentId=${enrollmentId}&toGroupId=${toGroupId}&date=${date}`,
      ),
    enabled: toGroupId !== null && date !== '',
  });
}

export function useFreezePreview(enrollmentId: string, from: string, to: string) {
  const api = useApi();
  return useQuery({
    queryKey: ['billing', 'freeze-preview', enrollmentId, from, to],
    queryFn: () =>
      api.request<FreezePreview>(
        `/billing/freeze-preview?enrollmentId=${enrollmentId}&from=${from}&to=${to}`,
      ),
    enabled: to !== '' && to >= from,
  });
}

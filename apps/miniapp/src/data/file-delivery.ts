import type { FileSendResult } from '@lg/contracts';
import { useMutation } from '@tanstack/react-query';
import { useApi } from './deps.js';

/**
 * Hisobot fayli (ADR 0011, T-224): PDF va Excel botga bitta kartochkada («Natijalar» T-214,
 * MS-29 T-215). Yuklab olish yoʻq — Telegram ichida ishonchsiz edi.
 */
export function useFileDelivery(o: { send: string; sendBody: unknown }) {
  const api = useApi();
  const send = useMutation({
    mutationFn: () => api.request<FileSendResult>(o.send, { method: 'POST', body: o.sendBody }),
  });
  return { send };
}

export type FileDelivery = ReturnType<typeof useFileDelivery>;

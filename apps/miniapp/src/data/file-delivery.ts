import type { FileLinkResponse, FileSendResult } from '@lg/contracts';
import { supports, useWebApp } from '@lg/ui-tg';
import { useMutation } from '@tanstack/react-query';
import { useApi } from './deps.js';

export type FileFormat = 'pdf' | 'excel';

/**
 * Hisobot fayli (ADR 0011; «Natijalar» T-214, MS-29 T-215): havola → Telegram'ning o'z yuklab
 * olish oynasi (`downloadFile`, 8.0+), eski Telegram'da — brauzerda ochiladi. Botga — PDF va
 * Excel bitta kartochkada.
 */
export function useFileDelivery(o: {
  link: string;
  linkBody: (format: FileFormat) => unknown;
  send: string;
  sendBody: unknown;
}) {
  const api = useApi();
  const wa = useWebApp();
  const download = useMutation({
    mutationFn: (format: FileFormat) =>
      api.request<FileLinkResponse>(o.link, { method: 'POST', body: o.linkBody(format) }),
    onSuccess: (r) => {
      if (wa.downloadFile && supports(wa, 'downloadFile'))
        wa.downloadFile({ url: r.url, file_name: r.fileName });
      else wa.openLink(r.url);
    },
  });
  const send = useMutation({
    mutationFn: () => api.request<FileSendResult>(o.send, { method: 'POST', body: o.sendBody }),
  });
  return { download, send };
}

export type FileDelivery = ReturnType<typeof useFileDelivery>;

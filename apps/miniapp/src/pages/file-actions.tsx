import { resultsMessages as t } from '@lg/i18n';
import { useHaptic } from '@lg/ui-tg';
import type { FileDelivery } from '../data/file-delivery.js';
import type { FileProps } from '../screens/results/kit.js';
import { ErrorNotice, OkNotice } from './notice.js';

const u = t.ui;

/** Fayl menyusi (PDF / Excel / botga) holati va natija xabari — «Natijalar» va MS-29 uchun bitta. */
export function useFileActions({ download, send }: FileDelivery): {
  props: FileProps;
  notice: React.JSX.Element;
} {
  const haptic = useHaptic();
  const done = { onSuccess: () => haptic.success(), onError: () => haptic.error() };
  const ok = download.isSuccess
    ? u.downloaded
    : send.data && (send.data.status === 'queued' ? u.sent : u.alreadySent);
  return {
    props: {
      busy: download.isPending || send.isPending,
      onDownload: (f) => {
        send.reset();
        download.mutate(f, done);
      },
      onSend: () => {
        download.reset();
        send.mutate(undefined, done);
      },
    },
    notice: (
      <>
        <ErrorNotice error={download.error ?? send.error} />
        <OkNotice text={ok ?? null} />
      </>
    ),
  };
}

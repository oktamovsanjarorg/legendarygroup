import { resultsMessages as t } from '@lg/i18n';
import { useHaptic } from '@lg/ui-tg';
import type { FileDelivery } from '../data/file-delivery.js';
import type { FileProps } from '../screens/results/kit.js';
import { ErrorNotice, OkNotice } from './notice.js';

const u = t.ui;

/** «Botga yuborish» holati va natija xabari — «Natijalar» va MS-29 uchun bitta (T-224). */
export function useFileActions({ send }: FileDelivery): {
  props: FileProps;
  notice: React.JSX.Element;
} {
  const haptic = useHaptic();
  const done = { onSuccess: () => haptic.success(), onError: () => haptic.error() };
  const ok = send.data && (send.data.status === 'queued' ? u.sent : u.alreadySent);
  return {
    props: { busy: send.isPending, onSend: () => send.mutate(undefined, done) },
    notice: (
      <>
        <ErrorNotice error={send.error} />
        <OkNotice text={ok ?? null} />
      </>
    ),
  };
}

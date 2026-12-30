import { miniappMessages as t } from '@lg/i18n';
import { BottomSheet, LoadingState, useBackButton, useHaptic } from '@lg/ui-tg';
import { useRef } from 'react';
import { type DebtorFilter, useRemindMany, useRemindPreview } from '../data/staff-debtors.js';
import { RemindAllView, RemindDoneView } from '../screens/staff/remind-all.js';
import { ErrorNotice } from './notice.js';

/** Koʻrib chiqish → yuborish → natija; yuborilayotganda yopilmaydi. */
export function RemindSheet({ filter, onClose }: { filter: DebtorFilter; onClose: () => void }) {
  const preview = useRemindPreview(filter);
  const send = useRemindMany();
  const haptic = useHaptic();
  const sending = useRef(false);
  const close = () => {
    if (!send.isPending) onClose();
  };
  useBackButton(close);
  const onSend = (studentIds: string[]) => {
    if (sending.current) return;
    sending.current = true;
    send.mutate(studentIds, {
      onSuccess: () => haptic.success(),
      onError: () => haptic.error(),
      onSettled: () => (sending.current = false),
    });
  };
  return (
    <BottomSheet label={t.debtors.remind} onClose={close} cards>
      {send.data ? (
        <RemindDoneView result={send.data} onClose={onClose} />
      ) : preview.data ? (
        <RemindAllView
          preview={preview.data}
          sending={send.isPending}
          notice={<ErrorNotice error={send.error} />}
          onSend={onSend}
        />
      ) : preview.error ? (
        <ErrorNotice error={preview.error} />
      ) : (
        <LoadingState rows={4} />
      )}
    </BottomSheet>
  );
}

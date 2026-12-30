import { miniappMessages as t } from '@lg/i18n';
import { BottomSheet, useBackButton } from '@lg/ui-tg';
import { useIsMutating } from '@tanstack/react-query';
import { PAY_MUTATION } from '../data/staff-pay.js';
import type { PayTarget } from '../data/use-pay-form.js';
import { PayPanel } from './pay-panel.js';

/** «Toʻladi» — roʻyxat ustida ochiladigan oyna; toʻlov ketayotganda yopilmaydi. */
export function PaySheet({ target, onClose }: { target: PayTarget | null; onClose: () => void }) {
  return target && <OpenSheet key={target.id} target={target} onClose={onClose} />;
}

function OpenSheet({ target, onClose }: { target: PayTarget; onClose: () => void }) {
  const saving = useIsMutating({ mutationKey: PAY_MUTATION }) > 0;
  const close = () => {
    if (!saving) onClose();
  };
  useBackButton(close);
  return (
    <BottomSheet label={t.payPanel.label} onClose={close} cards>
      <PayPanel target={target} onClose={onClose} />
    </BottomSheet>
  );
}

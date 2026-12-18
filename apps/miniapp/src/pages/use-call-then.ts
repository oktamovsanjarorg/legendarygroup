import { useHaptic } from '@lg/ui-tg';
import { type StaffCall, useStaffCall } from '../data/staff-call.js';

/** Amal + muvaffaqiyatda qaytish. */
export function useCallThen(to: () => void) {
  const call = useStaffCall();
  const haptic = useHaptic();
  return {
    call,
    run: (x: StaffCall) =>
      call.mutate(x, {
        onSuccess: () => {
          haptic.success();
          to();
        },
        onError: () => haptic.error(),
      }),
  };
}

import { errorText } from '@lg/ui-core';
import { useEffect } from 'react';
import { useGuardianInvite, useShareInvite } from '../data/guardian-invite.js';
import { InviteSheet } from '../screens/common/invite-guardian.js';

/** «Ulash» / «Taklif»: ota-onaga bir martalik havola — oʻquvchi kartasi va roʻyxatida bitta oyna. */
export function StudentInviteSheet(p: { id: string; name: string; onClose: () => void }) {
  const { mutate, data, isError, error } = useGuardianInvite(p.id, false);
  const share = useShareInvite();
  useEffect(() => mutate(), [mutate]);
  return (
    <InviteSheet
      name={p.name}
      url={data?.url ?? null}
      error={isError ? errorText(error) : null}
      onShare={share}
      onClose={p.onClose}
    />
  );
}

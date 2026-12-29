import { errorText } from '@lg/ui-core';
import { useEffect } from 'react';
import { useGuardianInvite, useShareInvite } from '../data/guardian-invite.js';
import { InviteSheet } from '../screens/common/invite-guardian.js';

/** «Ulash» / «Taklif»: ota-onaga bir martalik havola — xodimda va oʻquvchining oʻz profilida bitta oyna. */
export function StudentInviteSheet({
  id,
  ...look
}: {
  id: string;
  name?: string;
  hint?: string;
  qr?: boolean;
  onClose: () => void;
}) {
  const { mutate, data, isError, error } = useGuardianInvite(id, false);
  const share = useShareInvite();
  useEffect(() => mutate(), [mutate]);
  return (
    <InviteSheet
      {...look}
      url={data?.url ?? null}
      error={isError ? errorText(error) : null}
      onShare={share}
    />
  );
}

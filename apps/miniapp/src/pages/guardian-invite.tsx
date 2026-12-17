import { errorText } from '@lg/ui-core';
import type { ReactNode } from 'react';
import { useGuardianInvite } from '../data/guardian-invite.js';
import { InviteGuardian } from '../screens/common/invite-guardian.js';

/** T-222: taklif bloki — oʻquvchi profili va xodim kartochkasi uchun bitta. */
export function GuardianInviteBlock(p: {
  studentId: string;
  title?: string;
  hint: string;
  action?: string;
  children?: ReactNode;
}) {
  const invite = useGuardianInvite(p.studentId);
  return (
    <>
      {invite.isError && (
        <p role="alert" className="mx-2 rounded-xl bg-danger-bg p-3 text-sm text-danger">
          {errorText(invite.error)}
        </p>
      )}
      <InviteGuardian
        title={p.title}
        hint={p.hint}
        busy={invite.isPending}
        url={invite.data?.url ?? null}
        onInvite={() => invite.mutate()}
        action={p.action}
      >
        {p.children}
      </InviteGuardian>
    </>
  );
}

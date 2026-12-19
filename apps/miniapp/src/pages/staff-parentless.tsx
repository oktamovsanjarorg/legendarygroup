import { miniappMessages as t } from '@lg/i18n';
import { useHaptic } from '@lg/ui-tg';
import { useNavigate } from '@tanstack/react-router';
import { useState } from 'react';
import { QueryView } from '../data/query-view.js';
import { useGuardianCoverage, useSendGuardianSheet } from '../data/staff-parentless.js';
import { ParentlessView } from '../screens/staff/parentless.js';
import { ErrorNotice } from './notice.js';

/** F-01 «Ota-onasiz oʻquvchilar» (Q-9 a): guruhlar boʻyicha son va QR varaq. */
export function StaffParentlessPage() {
  const navigate = useNavigate();
  const haptic = useHaptic();
  const query = useGuardianCoverage();
  const send = useSendGuardianSheet();
  const [busy, setBusy] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const sheet = (groupId: string) => {
    setBusy(groupId);
    setNote(null);
    send.mutate(groupId, {
      onSuccess: (r) => {
        haptic.success();
        setNote(t.parentless.sent.replace('{n}', String(r.count)));
      },
      onSettled: () => setBusy(null),
    });
  };
  return (
    <>
      <QueryView query={query}>
        {(data) => (
          <ParentlessView
            data={data}
            busyGroupId={busy}
            note={note}
            onSheet={sheet}
            onList={() => void navigate({ to: '/staff/search' })}
          />
        )}
      </QueryView>
      <ErrorNotice error={send.error} />
    </>
  );
}

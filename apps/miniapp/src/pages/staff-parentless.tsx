import { miniappMessages as t } from '@lg/i18n';
import { useHaptic } from '@lg/ui-tg';
import { useNavigate } from '@tanstack/react-router';
import { useState } from 'react';
import { QueryView } from '../data/query-view.js';
import { useGuardianCoverage, useRemindParents } from '../data/staff-parentless.js';
import { ParentlessView } from '../screens/staff/parentless.js';
import { ErrorNotice } from './notice.js';

/** F-01 «Ota-onasi botda yoʻq» (Q-9 a). */
export function StaffParentlessPage() {
  const navigate = useNavigate();
  const haptic = useHaptic();
  const query = useGuardianCoverage();
  const remind = useRemindParents();
  const [note, setNote] = useState<string | null>(null);
  const send = () => {
    setNote(null);
    remind.mutate(undefined, {
      onSuccess: (r) => {
        haptic.success();
        setNote(t.parentless.reminded.replace('{n}', String(r.count)));
      },
    });
  };
  return (
    <>
      <ErrorNotice error={remind.error} />
      <QueryView query={query}>
        {(data) => (
          <ParentlessView
            data={data}
            busy={remind.isPending}
            note={note}
            onRemind={send}
            onGroup={(id) => void navigate({ to: '/staff/parentless/$id', params: { id } })}
          />
        )}
      </QueryView>
    </>
  );
}

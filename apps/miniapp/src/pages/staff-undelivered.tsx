import { miniappMessages as t } from '@lg/i18n';
import { useNavigate } from '@tanstack/react-router';
import { useState } from 'react';
import { QueryView } from '../data/query-view.js';
import { useBotBlocked } from '../data/staff-bot-blocked.js';
import { useRetryMessages, useUndelivered } from '../data/staff-undelivered.js';
import { unreached, type UnreachedFilter } from '../data/unreached.js';
import { UnreachedView } from '../screens/staff/unreached.js';
import { ErrorNotice, OkNotice } from './notice.js';

function Page({ initial }: { initial: UnreachedFilter }) {
  const navigate = useNavigate();
  const [filter, setFilter] = useState(initial);
  const messages = useUndelivered('all');
  const blocked = useBotBlocked();
  const retry = useRetryMessages();
  return (
    <QueryView query={messages}>
      {(items) => (
        <QueryView query={blocked}>
          {(list) => (
            <>
              <ErrorNotice error={retry.error} />
              <OkNotice text={retry.isSuccess ? t.undelivered.queued : null} />
              <UnreachedView
                people={unreached(list.items, items)}
                filter={filter}
                busy={retry.isPending}
                onFilter={setFilter}
                onRetry={(ids) => retry.mutate(ids)}
                onStudent={(id) => void navigate({ to: '/staff/student/$id', params: { id } })}
              />
            </>
          )}
        </QueryView>
      )}
    </QueryView>
  );
}

/** «Xabar bormayapti» (T-155, T-523, T-620). */
export const StaffUndeliveredPage = () => <Page initial="all" />;

/** Eski «Botni bloklaganlar» havolasi — shu sahifa, bloklaganlar tanlangan holda. */
export const StaffBotBlockedPage = () => <Page initial="blocked" />;

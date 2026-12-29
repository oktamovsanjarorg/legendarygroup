import { miniappMessages as t, tidyLabel } from '@lg/i18n';
import { LoadingState } from '@lg/ui-tg';
import { useState } from 'react';
import { useClock } from '../data/deps.js';
import { useGroupPayments } from '../data/group-pay.js';
import { QueryView } from '../data/query-view.js';
import { shiftPeriod } from '../data/staff-finance.js';
import { useGroups } from '../data/staff-org.js';
import { DEFAULT_FILTERS, useStudentList } from '../data/staff-students.js';
import type { PayTarget } from '../data/use-pay-form.js';
import { GroupPayView } from '../screens/staff/group-pay.js';
import { ErrorNotice } from './notice.js';
import { PaySheet } from './pay-sheet.js';

/** Qidiruv — markaz boʻyicha (2 belgidan); qisqa matnda guruh roʻyxati qoladi. */
function useFound(query: string) {
  const on = query.trim().length >= 2;
  const list = useStudentList({ ...DEFAULT_FILTERS, q: query }, on);
  return {
    items: on && list.data ? list.data : null,
    loading: on && list.isPending,
    error: on ? list.error : null,
    more: on && list.hasNextPage ? () => void list.fetchNextPage() : undefined,
  };
}

/** T-225, T-560 Toʻlovlar: guruh → roʻyxat → «Toʻladi» oynasi. `/staff/pay/search` ham shu sahifa. */
export function StaffGroupPayPage() {
  const today = useClock().today();
  const [period, setPeriod] = useState(today.slice(0, 7));
  const [picked, setPicked] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [target, setTarget] = useState<PayTarget | null>(null);
  const groups = useGroups('current');
  const groupId = picked ?? groups.data?.[0]?.id ?? null;
  const list = useGroupPayments(groupId, period);
  const found = useFound(query);
  const open =
    (view: PayTarget['view']) =>
    ({ id, name }: { id: string; name: string }) =>
      setTarget({ id, name, view, ...(found.items ? {} : { groupId: groupId ?? '', period }) });
  return (
    <QueryView query={groups} empty={{ when: (d) => d.length === 0, title: t.groupPay.noGroups }}>
      {(gs) => (
        <>
          <ErrorNotice error={list.error ?? found.error} />
          <GroupPayView
            groups={gs.map((x) => ({ id: x.id, name: tidyLabel(x.name) }))}
            groupId={groupId}
            onGroup={setPicked}
            period={period}
            today={today}
            onStep={(s) => setPeriod(shiftPeriod(period, s))}
            data={list.data ?? null}
            query={query}
            found={found.items}
            onMore={found.more}
            onQuery={setQuery}
            onPay={open('pay')}
            onPaid={open('paid')}
            onAhead={open('ahead')}
          />
          {(list.isPending || found.loading) && !list.error && <LoadingState />}
          <PaySheet target={target} onClose={() => setTarget(null)} />
        </>
      )}
    </QueryView>
  );
}

import { miniappMessages as t } from '@lg/i18n';
import { useHaptic } from '@lg/ui-tg';
import { useNavigate } from '@tanstack/react-router';
import { useState } from 'react';
import { useClock } from '../data/deps.js';
import { type GroupPayRow, useGroupPayments } from '../data/group-pay.js';
import { QueryView } from '../data/query-view.js';
import { shiftPeriod } from '../data/staff-finance.js';
import { useGroups } from '../data/staff-org.js';
import { useCreatePayment } from '../data/staff-pay.js';
import { GroupPayView, type QuickMethod } from '../screens/staff/group-pay.js';
import { ErrorNotice, OkNotice } from './notice.js';

/** Bitta «Toʻladi»: har bosishga yangi idempotentlik kaliti (BR-11) — takroriy bosish bitta toʻlov. */
function usePayOne() {
  const [key, setKey] = useState(() => crypto.randomUUID());
  const create = useCreatePayment(key);
  const [who, setWho] = useState<GroupPayRow | null>(null);
  const haptic = useHaptic();
  const pay = (r: GroupPayRow, method: QuickMethod) => {
    setWho(r);
    create.mutate(
      { studentId: r.studentId, amount: r.toClose.toString(), method },
      {
        onSuccess: () => (haptic.success(), setKey(crypto.randomUUID())),
        onError: () => haptic.error(),
      },
    );
  };
  return { create, who, pay };
}

/** T-225 Toʻlovlar: guruh → roʻyxat → «Toʻladi» (Sherzod modeli). */
export function StaffGroupPayPage() {
  const navigate = useNavigate();
  const current = useClock().today().slice(0, 7);
  const [period, setPeriod] = useState(current);
  const [picked, setPicked] = useState<string | null>(null);
  const [method, setMethod] = useState<QuickMethod>('cash');
  const groups = useGroups('current');
  const groupId = picked ?? groups.data?.[0]?.id ?? null;
  const list = useGroupPayments(groupId, period);
  const { create, who, pay } = usePayOne();
  const receipt = create.data?.receiptNumber;
  const done =
    receipt && who ? t.groupPay.done.replace('{name}', who.name).replace('{no}', receipt) : null;
  const open = (id: string) => void navigate({ to: '/staff/student/$id', params: { id } });
  return (
    <QueryView query={groups} empty={{ when: (d) => d.length === 0, title: t.groupPay.noGroups }}>
      {(gs) => (
        <>
          <ErrorNotice error={create.error ?? list.error} />
          <OkNotice text={create.isPending ? null : done} />
          <GroupPayView
            groups={gs.map((x) => ({ id: x.id, name: x.name }))}
            groupId={groupId}
            onGroup={setPicked}
            period={period}
            current={current}
            onStep={(s) => setPeriod(shiftPeriod(period, s))}
            method={method}
            onMethod={setMethod}
            data={list.data ?? null}
            busyId={create.isPending ? (who?.studentId ?? null) : null}
            onPay={(r) => pay(r, method)}
            onOther={(id) => void navigate({ to: '/staff/student/$id/pay', params: { id } })}
            onOpen={open}
            onSearch={() => void navigate({ to: '/staff/pay/search' })}
          />
        </>
      )}
    </QueryView>
  );
}

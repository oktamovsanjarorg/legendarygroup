import { miniappMessages as t } from '@lg/i18n';
import type { CreatePaymentInput } from '@lg/contracts';
import { useHaptic } from '@lg/ui-tg';
import { useNavigate } from '@tanstack/react-router';
import { useRef, useState } from 'react';
import { useClock } from '../data/deps.js';
import { type GroupPayRow, useGroupPayments } from '../data/group-pay.js';
import { usePayMethod } from '../data/pay-method.js';
import { QueryView } from '../data/query-view.js';
import { shiftPeriod } from '../data/staff-finance.js';
import { useGroups } from '../data/staff-org.js';
import { useCreatePayment } from '../data/staff-pay.js';
import { GroupPayView, QUICK_METHODS, type QuickMethod } from '../screens/staff/group-pay.js';
import { ErrorNotice, OkNotice } from './notice.js';

const signOf = (b: CreatePaymentInput) => [b.studentId, b.amount, b.method].join(':');

/**
 * Bitta «Toʻladi» (BR-11): kalit oʻquvchi + summa + usul boʻyicha, muvaffaqiyatgacha saqlanadi —
 * tarmoq xatosidan keyin qayta bosish bitta toʻlov. Umumiy kalit boʻlsa, bittasidagi xato
 * keyingi oʻquvchilarning toʻlovini ham 409 bilan toʻsib qoʻyardi.
 * Tugma toʻlovdan keyin ham band: roʻyxat (`listAt` — oxirgi yangilanishi) toʻlovdan keyin
 * yangilanmaguncha qatorda eski qarz turadi, qayta bosish ikkinchi toʻlov boʻlardi.
 */
function usePayOne(remember: (m: QuickMethod) => void, listAt: number) {
  const keys = useRef(new Map<string, string>());
  /** Oʻquvchi → toʻlov oʻtgan vaqt; hali ketayotgani — `Infinity`. */
  const [paidAt, setPaidAt] = useState<ReadonlyMap<string, number>>(new Map());
  const mark = (id: string, at: number) => setPaidAt((m) => new Map(m).set(id, at));
  const on = {
    paid: (body: CreatePaymentInput) => {
      keys.current.delete(signOf(body));
      mark(body.studentId, Date.now());
    },
    failed: (body: CreatePaymentInput) => mark(body.studentId, 0),
  };
  const create = useCreatePayment((body) => {
    const sign = signOf(body);
    const key = keys.current.get(sign) ?? crypto.randomUUID();
    keys.current.set(sign, key);
    return key;
  }, on);
  const [who, setWho] = useState<GroupPayRow | null>(null);
  const haptic = useHaptic();
  const pay = (r: GroupPayRow, method: QuickMethod) => {
    setWho(r);
    mark(r.studentId, Infinity);
    const body = { studentId: r.studentId, amount: r.toClose.toString(), method };
    create.mutate(body, {
      onSuccess: () => (haptic.success(), remember(method)),
      onError: () => haptic.error(),
    });
  };
  const busyIds = new Set([...paidAt].filter(([, at]) => at > listAt).map(([id]) => id));
  return { create, who, pay, busyIds };
}

/** T-225 Toʻlovlar: guruh → roʻyxat → «Toʻladi» (Sherzod modeli). */
export function StaffGroupPayPage() {
  const navigate = useNavigate();
  const current = useClock().today().slice(0, 7);
  const [period, setPeriod] = useState(current);
  const [picked, setPicked] = useState<string | null>(null);
  const [method, setMethod, remember] = usePayMethod(QUICK_METHODS, 'cash');
  const groups = useGroups('current');
  const groupId = picked ?? groups.data?.[0]?.id ?? null;
  const list = useGroupPayments(groupId, period);
  const { create, who, pay, busyIds } = usePayOne(remember, list.dataUpdatedAt);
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
            busyIds={busyIds}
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

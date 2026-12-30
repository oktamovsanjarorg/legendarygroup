import type { FirstMonthQuote, GroupListItem } from '@lg/contracts';
import { miniappMessages as t } from '@lg/i18n';
import { EmptyState, useHaptic } from '@lg/ui-tg';
import { useNavigate, useParams } from '@tanstack/react-router';
import { useState } from 'react';
import { useClock } from '../data/deps.js';
import { useAskFirstMonth } from '../data/first-month.js';
import { QueryView } from '../data/query-view.js';
import { useDecideJoin, useJoinRequests } from '../data/staff-joins.js';
import { useGroups } from '../data/staff-org.js';
import { JoinGroupView, JoinMonthView, JoinRequestsView } from '../screens/staff/join-requests.js';
import { useMe } from '../session/session.js';
import { ErrorNotice } from './notice.js';

type Decision = Parameters<ReturnType<typeof useDecideJoin>['mutate']>[0];

/** Qaror: muvaffaqiyat — roʻyxatga (`replace`: orqaga bosilsa guruh tanlashga qaytmaydi). */
function useDecision(done?: () => void) {
  const haptic = useHaptic();
  const navigate = useNavigate();
  const decide = useDecideJoin();
  const run = (d: Decision) =>
    decide.mutate(d, {
      onSuccess: () => {
        haptic.success();
        if (done) done();
        else void navigate({ to: '/staff/join-requests', replace: true });
      },
      onError: () => haptic.error(),
    });
  return { decide, run };
}

type Target = Pick<GroupListItem, 'id' | 'name'> & Partial<GroupListItem>;

/**
 * Guruh bosildi. Direktor/Admin oy oʻrtasida qabul qilsa — avval «qancha toʻlaydi?» (T-532);
 * savol kerak boʻlmasa yoki ustoz qabul qilsa — bosilgan zahoti qoʻshiladi (qolgan darslar).
 */
export function useJoinGroup(confirmNew: boolean, done?: () => void) {
  const today = useClock().today();
  const canAsk = useMe().permissions.includes('student.manage');
  const ask = useAskFirstMonth();
  const [step, setStep] = useState<{ id: string; group: Target; quote: FirstMonthQuote } | null>(
    null,
  );
  const { decide, run } = useDecision(done);
  /** 47-band: `confirmNew` — ogohlantirish koʻrsatilgan sahifadan, «boshqa bola» tasdigʻi. */
  const accept = (id: string, groupId: string, firstMonthFull = false, sure = confirmNew) =>
    run({
      id,
      decision: {
        action: 'group',
        groupId,
        ...(sure ? { confirmNew: sure } : {}),
        ...(firstMonthFull ? { firstMonthFull } : {}),
      },
    });
  const pick = (id: string, group: Target, sure = confirmNew) => {
    const add = () => accept(id, group.id, false, sure);
    if (!canAsk) return add();
    ask.mutate(
      { groupId: group.id, startDate: today },
      {
        onSuccess: (quote) => (quote.askFullMonth ? setStep({ id, group, quote }) : add()),
      },
    );
  };
  return {
    step,
    pick,
    accept,
    decide: run,
    back: () => setStep(null),
    busy: decide.isPending || ask.isPending,
    error: decide.error ?? ask.error,
  };
}

/** T-229 «Yangi oʻquvchilar» (Mini App; botdagi ustoz kartasi bilan bir xil qarorlar). */
export function StaffJoinRequestsPage() {
  const navigate = useNavigate();
  const list = useJoinRequests();
  const { decide, run } = useDecision();
  const { step, ...join } = useJoinGroup(false);
  return (
    <>
      <ErrorNotice error={decide.error ?? join.error} />
      <QueryView query={list}>
        {(items) => {
          const asking = step && items.find((r) => r.id === step.id);
          if (step && asking)
            return (
              <JoinMonthView
                req={asking}
                {...step}
                saving={join.busy}
                onBack={join.back}
                onSave={(full) => join.accept(step.id, step.group.id, full)}
              />
            );
          return (
            <JoinRequestsView
              items={items}
              busy={decide.isPending || join.busy}
              onInvited={(r, group) => join.pick(r.id, group)}
              onLink={(r, s) =>
                run({ id: r.id, decision: { action: 'link', studentId: s.studentId } })
              }
              onGroup={(r) =>
                void navigate({ to: '/staff/join-requests/$id/group', params: { id: r.id } })
              }
              onReject={(r) => run({ id: r.id, decision: { action: 'reject' } })}
            />
          );
        }}
      </QueryView>
    </>
  );
}

/** T-229 guruh tanlash (va oy oʻrtasida — shu oy uchun toʻlov). */
export function StaffJoinGroupPage() {
  const { id } = useParams({ from: '/staff/join-requests/$id/group' });
  const list = useJoinRequests();
  const groups = useGroups('current');
  const { step, ...join } = useJoinGroup(true);
  return (
    <>
      <ErrorNotice error={join.error} />
      <QueryView query={list}>
        {(items) => {
          const req = items.find((r) => r.id === id);
          if (!req) return <EmptyState title={t.joinReq.empty} hint={t.joinReq.emptyHint} />;
          if (step)
            return (
              <JoinMonthView
                req={req}
                {...step}
                saving={join.busy}
                onBack={join.back}
                onSave={(full) => join.accept(id, step.group.id, full)}
              />
            );
          return (
            <QueryView query={groups}>
              {(gs) => (
                <JoinGroupView
                  req={req}
                  groups={gs}
                  busy={join.busy}
                  onPick={(g) => join.pick(id, g)}
                />
              )}
            </QueryView>
          );
        }}
      </QueryView>
    </>
  );
}

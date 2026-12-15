import { miniappMessages as t } from '@lg/i18n';
import { EmptyState, useHaptic } from '@lg/ui-tg';
import { useNavigate, useParams } from '@tanstack/react-router';
import { QueryView } from '../data/query-view.js';
import { useDecideJoin, useJoinRequests } from '../data/staff-joins.js';
import { useGroups } from '../data/staff-org.js';
import { JoinGroupView, JoinRequestsView } from '../screens/staff/join-requests.js';
import { ErrorNotice } from './notice.js';

type Decision = Parameters<ReturnType<typeof useDecideJoin>['mutate']>[0];

/** Qaror: muvaffaqiyat — roʻyxatga (`replace`: orqaga bosilsa guruh tanlashga qaytmaydi). */
function useDecision() {
  const haptic = useHaptic();
  const navigate = useNavigate();
  const decide = useDecideJoin();
  const run = (d: Decision) =>
    decide.mutate(d, {
      onSuccess: () => {
        haptic.success();
        void navigate({ to: '/staff/join-requests', replace: true });
      },
      onError: () => haptic.error(),
    });
  return { decide, run };
}

/** T-229 «Yangi oʻquvchilar» (Mini App; botdagi ustoz kartasi bilan bir xil qarorlar). */
export function StaffJoinRequestsPage() {
  const navigate = useNavigate();
  const list = useJoinRequests();
  const { decide, run } = useDecision();
  return (
    <>
      {decide.isError && <ErrorNotice error={decide.error} />}
      <QueryView query={list}>
        {(items) => (
          <JoinRequestsView
            items={items}
            busy={decide.isPending}
            onLink={(r, s) =>
              run({ id: r.id, decision: { action: 'link', studentId: s.studentId } })
            }
            onGroup={(r) =>
              void navigate({ to: '/staff/join-requests/$id/group', params: { id: r.id } })
            }
            onReject={(r) => run({ id: r.id, decision: { action: 'reject' } })}
          />
        )}
      </QueryView>
    </>
  );
}

export function StaffJoinGroupPage() {
  const { id } = useParams({ from: '/staff/join-requests/$id/group' });
  const list = useJoinRequests();
  const groups = useGroups('current');
  const { decide, run } = useDecision();
  return (
    <>
      {decide.isError && <ErrorNotice error={decide.error} />}
      <QueryView query={list}>
        {(items) => {
          const req = items.find((r) => r.id === id);
          if (!req) return <EmptyState title={t.joinReq.empty} hint={t.joinReq.emptyHint} />;
          return (
            <QueryView query={groups}>
              {(gs) => (
                <JoinGroupView
                  req={req}
                  groups={gs}
                  busy={decide.isPending}
                  onPick={(g) =>
                    run({
                      id,
                      // 47-band: ogohlantirish koʻrsatilgan sahifadan — «boshqa bola» tasdigʻi
                      decision: { action: 'group', groupId: g.id, confirmNew: true },
                    })
                  }
                />
              )}
            </QueryView>
          );
        }}
      </QueryView>
    </>
  );
}

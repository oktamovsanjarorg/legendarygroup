import { miniappMessages as t } from '@lg/i18n';
import { useHaptic } from '@lg/ui-tg';
import { useNavigate, useParams } from '@tanstack/react-router';
import { useState } from 'react';
import { QueryView } from '../data/query-view.js';
import {
  type LinkDecision,
  useDecideLink,
  useLinkRequests,
  useStudentPick,
} from '../data/staff-links.js';
import { LinkStudentView, RejectLinkSheet } from '../screens/staff/link-requests.js';
import { ErrorNotice } from './notice.js';

/** Qaror berilgach — ro'yxatga (`replace`: orqaga bosilsa formaga qaytmaydi). */
function useDecision() {
  const haptic = useHaptic();
  const navigate = useNavigate();
  const decide = useDecideLink();
  const run = (d: LinkDecision) =>
    decide.mutate(d, {
      onSuccess: () => {
        haptic.success();
        void navigate({ to: '/staff/join-requests', replace: true });
      },
      onError: () => haptic.error(),
    });
  return { decide, run };
}

/** Ro'yxatda yo'q (boshqa xodim hal qilgan) — bo'sh holat. */
const gone = { title: t.linkReq.empty, hint: t.linkReq.emptyHint };

/** «Kimning ota-onasi?»; `reject` — eski rad etish havolasi: oyna ochiq keladi. */
function LinkPage({ id, reject = false }: { id: string; reject?: boolean }) {
  const list = useLinkRequests();
  const { decide, run } = useDecision();
  const [q, setQ] = useState('');
  const [rejecting, setRejecting] = useState(reject);
  const found = useStudentPick(q);
  return (
    <QueryView query={list} empty={{ when: (d) => !d.some((r) => r.id === id), ...gone }}>
      {(items) =>
        items
          .filter((r) => r.id === id)
          .map((req) => (
            <div key={req.id}>
              {!rejecting && <ErrorNotice error={decide.error} />}
              <LinkStudentView
                req={req}
                query={q}
                found={found.data ?? []}
                saving={decide.isPending}
                onQuery={setQ}
                onSave={(studentId, relation) => run({ kind: 'approve', req, studentId, relation })}
                onReject={() => setRejecting(true)}
              />
              {rejecting && (
                <RejectLinkSheet
                  req={req}
                  saving={decide.isPending}
                  notice={decide.error ? <ErrorNotice error={decide.error} /> : null}
                  onClose={() => setRejecting(false)}
                  onSave={(reason) => run({ kind: 'reject', req, reason })}
                />
              )}
            </div>
          ))
      }
    </QueryView>
  );
}

export function StaffLinkApprovePage() {
  const { id } = useParams({ from: '/staff/link-requests/$id/link' });
  return <LinkPage key={id} id={id} />;
}

export function StaffLinkRejectPage() {
  const { id } = useParams({ from: '/staff/link-requests/$id/reject' });
  return <LinkPage key={id} id={id} reject />;
}

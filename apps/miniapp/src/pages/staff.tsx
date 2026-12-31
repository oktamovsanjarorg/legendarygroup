import { errorText } from '@lg/ui-core';
import { useNavigate, useParams, useRouterState } from '@tanstack/react-router';
import { useState } from 'react';
import { QueryView } from '../data/query-view.js';
import {
  useApproval,
  useApprovals,
  useDecideApproval,
  useReviewDecision,
  useReviewQueue,
} from '../data/staff.js';
import { useDiscountPreview } from '../data/staff-payments.js';
import { ApprovalDecisionView, ApprovalsView } from '../screens/staff/approvals.js';
import { ReviewView } from '../screens/staff/review.js';
import { AfterRow } from './review-after.js';
import { useMe } from '../session/session.js';
import { StudentListScreen } from './student-list-screen.js';

const Alert = ({ error }: { error: unknown }) => (
  <p role="alert" className="mx-4 mt-3 rounded-xl bg-danger-bg p-3 text-sm text-danger">
    {errorText(error)}
  </p>
);

/** MS-02 chek navbati (FR-PAY-4, BR-13/14/15). */
export function StaffQueuePage() {
  const me = useMe();
  const [index, setIndex] = useState(0);
  const query = useReviewQueue(index, me.id);
  const decide = useReviewDecision();
  // Boshqa Admin ochib turgan chek — keyingisiga o'tiladi.
  const skip = () => setIndex((i) => i + 1);
  return (
    <QueryView query={query}>
      {(d) => (
        <>
          {decide.isError && <Alert error={decide.error} />}
          <ReviewView
            after={(studentId, amount) => <AfterRow studentId={studentId} amount={amount} />}
            item={d.item}
            position={d.position}
            total={d.total}
            busy={decide.isPending}
            onApprove={(id, amount) =>
              decide.mutate({ id, kind: 'confirm', amount }, { onError: skip })
            }
            onReject={(id, reason) =>
              decide.mutate({ id, kind: 'reject', reason }, { onError: skip })
            }
          />
        </>
      )}
    </QueryView>
  );
}

export function StaffApprovalsPage() {
  const navigate = useNavigate();
  const query = useApprovals();
  return (
    <QueryView query={query}>
      {(items) => (
        <ApprovalsView
          items={items}
          onOpen={(r) => void navigate({ to: '/staff/approvals/$id', params: { id: r.id } })}
        />
      )}
    </QueryView>
  );
}

/** Qaror — faqat Director (approval.decide); Admin'ga server 403 beradi. */
export function StaffApprovalPage() {
  const { id } = useParams({ from: '/staff/approvals/$id' });
  const navigate = useNavigate();
  const query = useApproval(id);
  const decide = useDecideApproval(id);
  const back = () => void navigate({ to: '/staff/approvals', replace: true });
  // Chegirmada yangi narx — serverdagi haqiqiy hisob (UI pul hisoblamaydi).
  const discount = query.data?.discount;
  const price = useDiscountPreview(
    discount?.enrollmentId ?? '',
    discount?.percent ?? 0,
    Boolean(discount),
  );
  return (
    <QueryView query={query}>
      {(r) => (
        <>
          {decide.isError && <Alert error={decide.error} />}
          <ApprovalDecisionView
            r={r}
            price={price.data}
            busy={decide.isPending}
            onStudent={(student) =>
              void navigate({ to: '/staff/student/$id', params: { id: student } })
            }
            onApprove={() => decide.mutate({ decision: 'approve' }, { onSuccess: back })}
            onReject={(note) =>
              decide.mutate({ decision: 'reject', note: note || undefined }, { onSuccess: back })
            }
          />
        </>
      )}
    </QueryView>
  );
}

/** MS-04 Oʻquvchilar; keng ekranda kartasi yonida ochiladi (`SPLITS`). */
export function StaffSearchPage() {
  const navigate = useNavigate();
  const { permissions } = useMe();
  const currentId = useRouterState({
    select: (s) => /^\/staff\/student\/([^/]+)/.exec(s.location.pathname)?.[1],
  });
  return (
    <StudentListScreen
      invite
      currentId={currentId}
      onOpen={(s) => void navigate({ to: '/staff/student/$id', params: { id: s.id } })}
      onNew={
        permissions.includes('student.manage')
          ? () => void navigate({ to: '/staff/new' })
          : undefined
      }
    />
  );
}

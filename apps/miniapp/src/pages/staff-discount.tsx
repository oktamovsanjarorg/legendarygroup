import { miniappMessages as t } from '@lg/i18n';
import { useNavigate, useParams } from '@tanstack/react-router';
import { useState } from 'react';
import { QueryView } from '../data/query-view.js';
import { useStaffCall } from '../data/staff-call.js';
import { discountCall, useDiscountPreview, useDiscounts } from '../data/staff-payments.js';
import { useStudentCard } from '../data/staff.js';
import { DiscountFormView } from '../screens/staff/discount-form.js';
import { useMe } from '../session/session.js';
import { ErrorNotice, OkNotice } from './notice.js';

/** MS-17 Oʻquvchi chegirmasi (BR-18): saqlashdan oldin keyingi oy summasi koʻrinadi. */
export function StaffDiscountPage() {
  const { id, enrollmentId } = useParams({ from: '/staff/student/$id/discount/$enrollmentId' });
  const navigate = useNavigate();
  const me = useMe();
  const card = useStudentCard(id);
  const call = useStaffCall();
  const [sent, setSent] = useState(false);
  const back = () =>
    void navigate({
      to: '/staff/student/$id/enrollment/$enrollmentId',
      params: { id, enrollmentId },
      replace: true,
    });
  const e = card.data?.enrollments.find((x) => x.id === enrollmentId);
  const [percent, setPercent] = useState<number | null>(null);
  const preview = useDiscountPreview(enrollmentId, percent ?? e?.discountPercent ?? 0);
  const discounts = useDiscounts();
  if (sent) return <OkNotice text={t.staffDiscounts.requestSent} />;
  return (
    <QueryView query={discounts}>
      {(d) =>
        e ? (
          <>
            <ErrorNotice error={call.error} />
            <DiscountFormView
              student={card.data?.student.fullName ?? ''}
              group={e.group.name}
              initial={e.discountPercent ?? 0}
              limit={me.activeRole === 'director' ? null : d.adminLimitPercent}
              preview={preview.data}
              onPercent={setPercent}
              saving={call.isPending}
              onSave={({ direct, ...v }) =>
                call.mutate(discountCall({ enrollmentId, ...v }, direct), {
                  onSuccess: () => (direct ? back() : setSent(true)),
                })
              }
            />
          </>
        ) : (
          <ErrorNotice error={card.error} />
        )
      }
    </QueryView>
  );
}

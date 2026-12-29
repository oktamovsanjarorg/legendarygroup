import { errorText } from '@lg/ui-core';
import { useNavigate } from '@tanstack/react-router';
import { useState } from 'react';
import { useGuardianInvite, useShareInvite } from '../data/guardian-invite.js';
import { resetResultsPeriod } from '../data/results-period.js';
import { useBillingSetupState } from '../data/staff-setup.js';
import { useStudentCard } from '../data/staff.js';
import { InviteSheet } from '../screens/common/invite-guardian.js';
import { StudentHead, type StudentTab } from '../screens/staff/student-head.js';
import { useMe } from '../session/session.js';

const TAB_PATH = {
  overview: '/staff/student/$id',
  results: '/staff/student/$id/results',
  finance: '/staff/student/$id/finance',
} as const satisfies Record<StudentTab, string>;

/** Boʻlakdan boʻlakka oʻtish tarixni choʻzmaydi: «Orqaga» — roʻyxatga (yoki kelgan joyiga). */
export function useStudentTab(id: string) {
  const navigate = useNavigate();
  return (tab: StudentTab) => {
    // Kartadagi sonlar shu oyniki — «Natijalar» ham shu oydan ochiladi.
    if (tab === 'results') resetResultsPeriod();
    void navigate({ to: TAB_PATH[tab], params: { id }, replace: true });
  };
}

type Card = NonNullable<ReturnType<typeof useStudentCard>['data']>;

/** Ota-onalar; hech birining telefoni boʻlmasa — oʻquvchining oʻzi. */
function contactsOf({ student, guardians }: Card) {
  const parents = guardians.filter((g) => g.phone !== '');
  if (parents.length > 0 || !student.phone) return parents;
  return [{ name: student.fullName, relation: '', phone: student.phone }];
}

function useInvite(id: string) {
  const [open, setOpen] = useState(false);
  const invite = useGuardianInvite(id, false);
  const share = useShareInvite();
  return {
    start: () => {
      setOpen(true);
      invite.mutate();
    },
    sheet: open && (
      <InviteSheet
        url={invite.data?.url ?? null}
        error={invite.isError ? errorText(invite.error) : null}
        onShare={share}
        onClose={() => setOpen(false)}
      />
    ),
  };
}

/** Oʻquvchi kartasining tepasi — «Umumiy», «Natijalar», «Toʻlovlar»da bir xil (T-552). */
export function StudentHeadBar({ id, tab }: { id: string; tab: StudentTab }) {
  const { permissions } = useMe();
  const navigate = useNavigate();
  const card = useStudentCard(id).data;
  const can = (p: (typeof permissions)[number]) => permissions.includes(p);
  const needsSetup = useBillingSetupState(id, can('student.manage')).data?.done === false;
  const invite = useInvite(id);
  const onTab = useStudentTab(id);
  if (!card) return null;
  const open = card.archivedAt === null;
  const manage = open && can('student.manage');
  const go =
    (to: '/staff/student/$id/pay' | '/staff/student/$id/edit' | '/staff/student/$id/setup') => () =>
      void navigate({ to, params: { id } });
  const tabs: StudentTab[] = ['overview'];
  if (can('results.view')) tabs.push('results');
  if (can('billing.view')) tabs.push('finance');
  return (
    <>
      <StudentHead
        name={card.hit.name}
        code={card.hit.code}
        groups={card.hit.groups}
        archived={!open}
        blocked={card.guardians.some((g) => g.botBlocked)}
        contacts={contactsOf(card)}
        onPay={open && can('payment.create') ? go('/staff/student/$id/pay') : undefined}
        onInvite={open ? invite.start : undefined}
        onEdit={manage ? go('/staff/student/$id/edit') : undefined}
        onSetup={manage && needsSetup ? go('/staff/student/$id/setup') : undefined}
        tab={tab}
        tabs={tabs}
        onTab={onTab}
      />
      {invite.sheet}
    </>
  );
}

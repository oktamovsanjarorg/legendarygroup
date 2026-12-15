import type { StaffViewKind, StudentListRow } from '@lg/contracts';
import { miniappMessages as t } from '@lg/i18n';
import { errorText } from '@lg/ui-core';
import { ActionSheet, ErrorState } from '@lg/ui-tg';
import { useNavigate } from '@tanstack/react-router';
import { useState } from 'react';
import { useViewCandidates } from '../data/staff-view.js';
import { StudentViewPicker } from '../screens/staff/student-view.js';
import { useSession } from '../session/session.js';
import { useStaffView } from '../session/staff-view.js';

/**
 * Xodim (ustoz, admin, direktor) o'quvchi yoki ota-ona panelini ochadi (Sanjar, 2026-12-15).
 * Ota-ona paneli to'lovlarni ham ko'rsatadi — faqat moliyani ko'ra oladiganlarga.
 */
export function StaffViewPage() {
  const navigate = useNavigate();
  const { open } = useStaffView();
  const canGuardian = useSession().permissions.has('billing.view');
  const [q, setQ] = useState('');
  const [picked, setPicked] = useState<StudentListRow | null>(null);
  const [error, setError] = useState<unknown>(null);
  const list = useViewCandidates(q);
  const go = (view: StaffViewKind) => {
    if (!picked) return;
    const s = picked;
    setPicked(null);
    open({ view, studentId: s.id, name: s.fullName, code: String(s.code) })
      .then(() => navigate({ to: '/', replace: true }))
      .catch(setError);
  };
  const actions: { label: string; onSelect: () => void }[] = [
    { label: t.staffView.asStudent, onSelect: () => go('student') },
  ];
  if (canGuardian) actions.push({ label: t.staffView.asGuardian, onSelect: () => go('guardian') });
  return (
    <>
      {error !== null && <ErrorState message={errorText(error)} onRetry={() => setError(null)} />}
      <StudentViewPicker q={q} onQuery={setQ} rows={list.data} onPick={setPicked} />
      <ActionSheet
        open={picked !== null}
        title={picked?.fullName ?? ''}
        actions={actions}
        cancelLabel={t.attendance.cancel}
        onClose={() => setPicked(null)}
      />
    </>
  );
}

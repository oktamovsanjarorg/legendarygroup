import type { GroupListItem, StudentDetail } from '@lg/contracts';
import { webMessages as t } from '@lg/i18n';
import { Button, ErrorState, ForbiddenState, LoadingState } from '@lg/ui-web';
import { useQuery } from '@tanstack/react-query';
import { Link, useNavigate } from '@tanstack/react-router';
import { Archive, ArchiveRestore, ChevronLeft, Pencil, UserPlus, WalletCards } from 'lucide-react';
import { useState } from 'react';
import { api } from '../../api/client.js';
import { errorView } from '../../api/errors.js';
import { useAuth } from '../../auth/auth.js';
import { FormError } from '../../components/panel-section.js';
import { type CardTab, StudentCardView } from '../../screens/f1/student-card.js';
import { EnrollmentsTab } from './enrollments-tab.js';
import { InfoTab } from './info-tab.js';
import { ReceiptsTab } from './receipts-tab.js';
import { EditDrawer, EnrollDrawer, GuardianDrawer } from './student-drawers.js';
import { SetupDrawer, useSetupState } from './setup-drawer.js';
import { useEnrollments, useStudent, useStudentCall } from './use-students.js';
import { todayYmd } from '../../lib/today.js';

const c = t.studentCard;
/** Davomat, baholar, hisob tablari — o'z vazifalari bilan (T-112, T-301, T-202). */
const tabsFor = (perms: ReadonlySet<string>): readonly CardTab[] =>
  perms.has('billing.view') ? ['info', 'groups', 'receipts'] : ['info', 'groups'];
type Panel = 'edit' | 'guardian' | 'enroll' | 'setup' | null;

const useGroupOptions = (enabled: boolean) =>
  useQuery({
    queryKey: ['groups', 'list', 'current'],
    queryFn: () => api.request<GroupListItem[]>('/groups?status=current'),
    enabled,
    select: (gs) => gs.map((g) => ({ value: g.id, label: g.name })),
  }).data ?? [];

interface ActionsProps {
  s: StudentDetail;
  onPanel: (p: Panel) => void;
  /** T-145: joriy oy hisobi hali yo'q — boshlang'ich holatni sozlash mumkin. */
  needsSetup: boolean;
}

function Actions({ s, onPanel, needsSetup }: ActionsProps) {
  const act = useStudentCall();
  const archived = Boolean(s.archivedAt);
  const toggleArchive = () => {
    const sure = archived || window.confirm(c.confirmArchive.replace('{name}', s.fullName));
    if (sure)
      act.mutate({ path: `/students/${s.id}/${archived ? 'restore' : 'archive'}`, method: 'POST' });
  };
  return (
    <>
      <FormError error={act.error} />
      <Button variant="ghost" loading={act.isPending} onClick={toggleArchive}>
        {archived ? (
          <ArchiveRestore className="size-4" aria-hidden />
        ) : (
          <Archive className="size-4" aria-hidden />
        )}
        {archived ? t.common.restore : t.common.archive}
      </Button>
      {!archived && (
        <>
          {needsSetup && (
            <Button variant="secondary" onClick={() => onPanel('setup')}>
              <WalletCards className="size-4" aria-hidden />
              {c.setup.open}
            </Button>
          )}
          <Button variant="secondary" onClick={() => onPanel('edit')}>
            <Pencil className="size-4" aria-hidden />
            {c.edit}
          </Button>
          <Button onClick={() => onPanel('enroll')}>
            <UserPlus className="size-4" aria-hidden />
            {c.enroll}
          </Button>
        </>
      )}
    </>
  );
}

function TabBody({ tab, s, editable, groups, onGuardian }: TabBodyProps) {
  if (tab === 'groups')
    return <EnrollmentsTab studentId={s.id} groups={groups} canManage={editable} />;
  if (tab === 'receipts') return <ReceiptsTab studentId={s.id} />;
  return <InfoTab s={s} canManage={editable} onAddGuardian={onGuardian} />;
}

interface TabBodyProps {
  tab: CardTab;
  s: StudentDetail;
  editable: boolean;
  groups: ReturnType<typeof useGroupOptions>;
  onGuardian: () => void;
}

function Card({ s, canManage }: { s: StudentDetail; canManage: boolean }) {
  const { permissions } = useAuth();
  const [tab, setTab] = useState<CardTab>('info');
  const [panel, setPanel] = useState<Panel>(null);
  const groups = useGroupOptions(canManage);
  const setup = useSetupState(s.id, canManage && !s.archivedAt);
  const enrollments = useEnrollments(panel === 'setup' ? s.id : '');
  const today = todayYmd();
  const close = () => setPanel(null);
  const editable = canManage && !s.archivedAt;
  return (
    <>
      <StudentCardView
        s={{ name: s.fullName, code: `LG-${s.code}`, status: s.archivedAt ? 'archived' : 'active' }}
        tab={tab}
        tabs={tabsFor(permissions)}
        actions={
          canManage && <Actions s={s} onPanel={setPanel} needsSetup={setup.data?.done === false} />
        }
        onTab={setTab}
      >
        <TabBody
          tab={tab}
          s={s}
          editable={editable}
          groups={groups}
          onGuardian={() => setPanel('guardian')}
        />
      </StudentCardView>
      {panel === 'edit' && <EditDrawer s={s} onClose={close} />}
      {panel === 'guardian' && <GuardianDrawer s={s} onClose={close} />}
      {panel === 'setup' && enrollments.data && (
        <SetupDrawer
          studentId={s.id}
          enrollments={enrollments.data.filter((e) => e.endDate === null || e.endDate >= today)}
          today={today}
          onClose={close}
        />
      )}
      {panel === 'enroll' && (
        <EnrollDrawer
          s={s}
          groups={groups}
          onClose={() => {
            close();
            setTab('groups');
          }}
        />
      )}
    </>
  );
}

/** W-06 O'quvchi kartochkasi (T-105/T-106): `student.view`; o'zgartirish — `student.manage`. */
export function StudentCardPage({ id }: { id: string }) {
  const { permissions } = useAuth();
  const navigate = useNavigate();
  const student = useStudent(id);
  if (!permissions.has('student.view'))
    return <ForbiddenState onHome={() => void navigate({ to: '/' })} />;
  return (
    <>
      <Link
        to="/students"
        className="mb-3 inline-flex items-center gap-1 text-sm text-link hover:underline"
      >
        <ChevronLeft className="size-4" aria-hidden />
        {c.back}
      </Link>
      {student.isPending ? (
        <LoadingState rows={5} />
      ) : student.isError ? (
        <ErrorState {...errorView(student.error, () => void student.refetch())} />
      ) : (
        <Card s={student.data} canManage={permissions.has('student.manage')} />
      )}
    </>
  );
}

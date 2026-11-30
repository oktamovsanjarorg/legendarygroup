import type { GroupDetail } from '@lg/contracts';
import { ForbiddenState } from '@lg/ui-tg';
import { useNavigate, useParams } from '@tanstack/react-router';
import { useStaffCall } from '../data/staff-call.js';
import { useGroup } from '../data/staff-groups.js';
import { QueryView } from '../data/query-view.js';
import { GroupGradingView } from '../screens/staff/group-grading.js';
import { useMe } from '../session/session.js';
import { ErrorNotice } from './notice.js';

/** MS-12a Baholash sozlamasi (T-183, BR-33a): shkala o'zgarsa baholar serverda o'tkaziladi. */
export function StaffGroupGradingPage() {
  const { id } = useParams({ from: '/staff/groups/$id/grading' });
  const navigate = useNavigate();
  const canManage = useMe().permissions.includes('group.manage');
  const call = useStaffCall<GroupDetail>();
  const group = useGroup(id);
  if (!canManage) return <ForbiddenState />;
  return (
    <QueryView query={group}>
      {(g) => (
        <>
          <ErrorNotice error={call.error} />
          <GroupGradingView
            groupName={g.name}
            initial={g.gradingConfig}
            saving={call.isPending}
            onSave={(body) =>
              call.mutate(
                { path: `/grades/groups/${id}/config`, method: 'PUT', body },
                {
                  onSuccess: () =>
                    void navigate({ to: '/staff/groups/$id', params: { id }, replace: true }),
                },
              )
            }
          />
        </>
      )}
    </QueryView>
  );
}

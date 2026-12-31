import { useNavigate, useParams } from '@tanstack/react-router';
import { useGroup } from '../data/staff-groups.js';
import { useMe } from '../session/session.js';
import { TestScoresScreen } from './teacher-test-import.js';
import { GroupTestsScreen } from './teacher-tests.js';

/** MS-25 Testlar (T-154): ustoz MT-07/08 oqimi bilan bir xil; boshqarish — `test.manage`. */
const useCanManage = () => useMe().permissions.includes('test.manage');

export function StaffTestsPage() {
  const { id } = useParams({ from: '/staff/groups/$id/tests' });
  const navigate = useNavigate();
  const group = useGroup(id);
  return (
    <GroupTestsScreen
      groupId={id}
      groupName={group.data?.name ?? ''}
      onPaperScores={
        useCanManage()
          ? () => void navigate({ to: '/tests/new', search: { mode: 'paper', group: id } })
          : undefined
      }
    />
  );
}

export function StaffTestPage() {
  const { testId } = useParams({ from: '/staff/groups/$id/tests/$testId' });
  return <TestScoresScreen testId={testId} />;
}

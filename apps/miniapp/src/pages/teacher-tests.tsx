import type { TeacherTestItem } from '@lg/contracts';
import { useNavigate, useParams, useSearch } from '@tanstack/react-router';
import { useClock } from '../data/deps.js';
import { QueryView } from '../data/query-view.js';
import { useTeacherGroup } from '../data/teacher.js';
import { useTeacherTests, useTestAudience } from '../data/teacher-tests.js';
import { TestsHomeView, TodayTestsSection } from '../screens/teacher/tests-home.js';
import { useMe } from '../session/session.js';
import { isStaffRole, NewTestEditor } from './new-test-editor.js';

/** Onlayn test — oʻz sahifasi; qogʻoz test — ball kiritish, eʼlon qilingani — natijalar. */
export function useOpenTest() {
  const navigate = useNavigate();
  const staff = isStaffRole(useMe().activeRole);
  return (x: TeacherTestItem) => {
    const testId = x.id;
    const id = x.groups[0]?.id;
    if (x.mode === 'online') return void navigate({ to: '/tests/$testId', params: { testId } });
    if (x.state === 'closed' || !id)
      return void navigate({ to: '/results/test/$testId', params: { testId } });
    void navigate({
      to: staff ? '/staff/groups/$id/tests/$testId' : '/group/$id/tests/$testId/import',
      params: { id, testId },
    });
  };
}

/** MT-07 «Testlar» (T-535): ustozda pastki menyuda, Direktor va Administratorda «Menyu» ichida. */
export function TeacherTestsHomePage() {
  const navigate = useNavigate();
  const nowMs = useClock().nowMs();
  const onOpen = useOpenTest();
  const staff = isStaffRole(useMe().activeRole);
  return (
    <QueryView query={useTeacherTests()}>
      {(tests) => (
        <TestsHomeView
          tests={tests}
          nowMs={nowMs}
          groupFilter={staff}
          onNew={() => void navigate({ to: '/tests/new' })}
          onOpen={onOpen}
        />
      )}
    </QueryView>
  );
}

/** Bitta guruh testlari: ustozning guruh sahifasidan va xodimning guruhidan bir xil koʻrinish. */
export function GroupTestsScreen(p: {
  groupId: string;
  groupName: string;
  onPaperScores?: () => void;
  onWriteQuestions?: () => void;
}) {
  const navigate = useNavigate();
  const nowMs = useClock().nowMs();
  const onOpen = useOpenTest();
  return (
    <QueryView query={useTeacherTests(p.groupId)}>
      {(tests) => (
        <TestsHomeView
          tests={tests}
          nowMs={nowMs}
          groupName={p.groupName}
          onNew={() => void navigate({ to: '/tests/new', search: { group: p.groupId } })}
          onOpen={onOpen}
          onPaperScores={p.onPaperScores}
          onWriteQuestions={p.onWriteQuestions}
        />
      )}
    </QueryView>
  );
}

export function TeacherTestsPage() {
  const { id } = useParams({ from: '/group/$id/tests' });
  const navigate = useNavigate();
  const group = useTeacherGroup(id, useMe().id);
  return (
    <GroupTestsScreen
      groupId={id}
      groupName={group.data?.group.name ?? ''}
      onPaperScores={() => void navigate({ to: '/group/$id/tests/new', params: { id } })}
      onWriteQuestions={() =>
        void navigate({ to: '/group/$id/tests/import-questions', params: { id } })
      }
    />
  );
}

/** «Yangi test» — guruhga kirmasdan; `?group=` — guruh ichidan ochilgan. */
export function TeacherNewTestPage() {
  const { step, group } = useSearch({ from: '/tests/new' });
  return (
    <QueryView query={useTestAudience()}>
      {(options) => <NewTestEditor options={options} step={step} groupId={group} />}
    </QueryView>
  );
}

/** «Bugun»dagi «Testlar» bloki; yuklanmasa ham «Yangi test» turadi. */
export function TodayTests() {
  const navigate = useNavigate();
  const onOpen = useOpenTest();
  const allowed = useMe().permissions.includes('test.manage');
  const tests = useTeacherTests(undefined, allowed).data ?? [];
  if (!allowed) return null;
  return (
    <TodayTestsSection
      tests={tests.filter((x) => x.state === 'open')}
      onOpen={onOpen}
      onNew={() => void navigate({ to: '/tests/new' })}
    />
  );
}

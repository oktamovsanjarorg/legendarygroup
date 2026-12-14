import { errorText } from '@lg/ui-core';
import { ForbiddenState } from '@lg/ui-tg';
import { useNavigate, useParams } from '@tanstack/react-router';
import { useLessonAttendance } from '../data/attendance.js';
import { QueryView } from '../data/query-view.js';
import { useTeacherGroup } from '../data/teacher.js';
import { useQuickTest, useTestRoster } from '../data/tests.js';
import { QuickTestView } from '../screens/teacher/quick-test.js';
import { useMe } from '../session/session.js';

function QuickTestForm(p: { groupId: string; groupName: string; date: string }) {
  const navigate = useNavigate();
  const roster = useTestRoster(p.groupId, p.date);
  const save = useQuickTest(p.groupId);
  return (
    <QueryView query={roster} rows={8}>
      {(r) => (
        <QuickTestView
          groupName={p.groupName}
          date={p.date}
          students={r.items.map((x) => ({ id: x.studentId, name: x.fullName }))}
          saving={save.isPending}
          error={save.error ? errorText(save.error) : undefined}
          onSave={(test) =>
            save.mutate(
              { title: test.title, maxScore: test.maxScore, date: p.date, results: test.results },
              {
                // Natija sahifasi (T-311): tekshirib, ota-onalarga eʼlon qilish shu yerda
                onSuccess: (testId) =>
                  void navigate({
                    to: '/group/$id/tests/$testId/import',
                    params: { id: p.groupId, testId },
                    replace: true,
                  }),
              },
            )
          }
        />
      )}
    </QueryView>
  );
}

/** T-312: dars ichidan tezkor test — faqat asosiy ustoz (Q-62), sana — dars kuni. */
export function TeacherQuickTestPage() {
  const { id } = useParams({ from: '/lesson/$id/quick-test' });
  const me = useMe();
  const navigate = useNavigate();
  const att = useLessonAttendance(id);
  const groupId = att.data?.groupId ?? '';
  const group = useTeacherGroup(groupId, me.id);
  return (
    <QueryView query={att} rows={8}>
      {(a) => (
        <QueryView query={group} rows={2}>
          {(g) =>
            g?.group.role !== 'main' ? (
              <ForbiddenState onHome={() => void navigate({ to: '/' })} />
            ) : (
              <QuickTestForm groupId={a.groupId} groupName={g.group.name} date={a.date} />
            )
          }
        </QueryView>
      )}
    </QueryView>
  );
}

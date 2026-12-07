import { errorText } from '@lg/ui-core';
import { Navigate, useNavigate, useParams } from '@tanstack/react-router';
import { useState } from 'react';
import { useLessonAttendance } from '../data/attendance.js';
import { useClock } from '../data/deps.js';
import { useLessonGrades, useSaveGrades } from '../data/grades.js';
import { QueryView } from '../data/query-view.js';
import { editDeadline } from '../data/student-map.js';
import { GradesView } from '../screens/teacher/grades.js';
import { LessonTabs } from '../screens/teacher/lesson-tabs.js';
import { useMe } from '../session/session.js';

/** «Davomat» — ustozda MT-02, xodimda MS-13 dars davomati. */
function useToAttendance(id: string) {
  const navigate = useNavigate();
  const staff = useMe().activeRole !== 'teacher';
  return () =>
    void navigate({
      to: staff ? '/staff/lessons/$id/attendance' : '/lesson/$id',
      params: { id },
      replace: true,
    });
}

/** Ustozda alohida baho sahifasi yo'q (T-217) — eski havola dars ekraniga; xodim — MS-13 oqimi. */
export function LessonGradesPage() {
  const { id } = useParams({ from: '/lesson/$id/grades' });
  const teacher = useMe().activeRole === 'teacher';
  if (teacher) return <Navigate to="/lesson/$id" params={{ id }} replace />;
  return <StaffLessonGrades id={id} />;
}

/** MT-02b baho qo'yish xodim uchun (T-301, FR-GRD-1, BR-33/37): ro'yxat davomatdan. */
function StaffLessonGrades({ id }: { id: string }) {
  const clock = useClock();
  const att = useLessonAttendance(id);
  const grades = useLessonGrades(id);
  const save = useSaveGrades(id);
  const [result, setResult] = useState<'saved' | 'queued' | null>(null);
  const toAttendance = useToAttendance(id);
  return (
    <>
      <LessonTabs active="grades" onChange={(tab) => tab === 'attendance' && toAttendance()} />
      <QueryView query={att} rows={8}>
        {(a) => (
          <QueryView query={grades} rows={8}>
            {(gr) => (
              <>
                {save.isError && (
                  <p
                    role="alert"
                    className="mx-4 mt-3 rounded-xl bg-danger-bg p-3 text-sm text-danger"
                  >
                    {errorText(save.error)}
                  </p>
                )}
                <GradesView
                  lesson={a.lesson}
                  students={a.students}
                  absent={
                    new Set(
                      Object.entries(a.saved ?? {})
                        .filter(([, m]) => m.kind === 'absent')
                        .map(([sid]) => sid),
                    )
                  }
                  grades={gr}
                  locked={clock.nowMs() > editDeadline(gr.date).getTime()}
                  saving={save.isPending}
                  result={result}
                  onSave={(items, comments) =>
                    save.mutateAsync({ grades: items, comments }).then(setResult)
                  }
                />
              </>
            )}
          </QueryView>
        )}
      </QueryView>
    </>
  );
}

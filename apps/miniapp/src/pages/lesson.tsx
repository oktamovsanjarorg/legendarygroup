import { errorMessages } from '@lg/i18n';
import { errorText } from '@lg/ui-core';
import { useNavigate, useParams } from '@tanstack/react-router';
import { useLessonAttendance, useMarkAttendance } from '../data/attendance.js';
import { useClock } from '../data/deps.js';
import { useLessonGrades, useSaveGrades } from '../data/grades.js';
import { QueryView } from '../data/query-view.js';
import { editDeadline } from '../data/student-map.js';
import { useMe } from '../session/session.js';
import { type LessonSaveInput, LessonView } from '../screens/teacher/lesson.js';
import type { LessonSaveResult } from '../screens/teacher/lesson-form.js';

/**
 * Davomat, keyin baholar — ketma-ket; biri oflayn navbatga tushsa — xulosada «oflayn».
 * `reason` — xodim o'tgan kun davomatini o'zgartirsa (BR-30).
 */
export function useSaveLesson(id: string, reason?: string) {
  const mark = useMarkAttendance(id);
  const grades = useSaveGrades(id);
  const save = async (input: LessonSaveInput): Promise<LessonSaveResult> => {
    const att = input.marks
      ? await mark.mutateAsync({ marks: input.marks, ...(reason ? { reason } : {}) })
      : null;
    const gr =
      input.grades.length + input.comments.length > 0
        ? await grades.mutateAsync({ grades: input.grades, comments: input.comments })
        : null;
    return {
      quietUntil: att?.kind === 'saved' ? att.quietUntil : null,
      offline: att?.kind === 'queued' || gr === 'queued',
    };
  };
  const error = mark.error ?? grades.error;
  return { save, saving: mark.isPending || grades.isPending, error };
}

/** Darsdan guruh jurnaliga (natijalar PDF); ruxsat boʻlmasa — havolasiz. */
export function useResultsLink() {
  const navigate = useNavigate();
  const { permissions } = useMe();
  const allowed = permissions.includes('results.view') && permissions.includes('group.view');
  return (groupId: string) =>
    allowed
      ? () => void navigate({ to: '/results/journal/$groupId', params: { groupId } })
      : undefined;
}

/** MT-02 dars: davomat va baho bitta ekranda (T-217; T-111, T-301, BR-30/31/33/37). */
export function LessonPage() {
  const { id } = useParams({ from: '/lesson/$id' });
  const clock = useClock();
  const navigate = useNavigate();
  const att = useLessonAttendance(id);
  const gradesQuery = useLessonGrades(id);
  const s = useSaveLesson(id);
  const results = useResultsLink();
  return (
    <QueryView query={att} rows={8}>
      {(a) => (
        <QueryView query={gradesQuery} rows={8}>
          {(gr) => (
            <>
              {s.error && (
                <p
                  role="alert"
                  className="mx-4 mt-3 rounded-xl bg-danger-bg p-3 text-sm text-danger"
                >
                  {errorText(s.error)}
                </p>
              )}
              <LessonView
                lesson={a.lesson}
                students={a.students}
                saved={a.saved}
                attendanceLocked={a.canEdit ? undefined : errorMessages.ATTENDANCE_LOCKED_PAST}
                grades={gr.kinds.length > 0 ? gr : null}
                gradesLocked={clock.nowMs() > editDeadline(gr.date).getTime()}
                saving={s.saving}
                onSave={s.save}
                onResults={a.lesson.substitute ? undefined : results(a.groupId)}
                onQuickTest={
                  a.lesson.substitute
                    ? undefined
                    : () => void navigate({ to: '/lesson/$id/quick-test', params: { id } })
                }
              />
            </>
          )}
        </QueryView>
      )}
    </QueryView>
  );
}

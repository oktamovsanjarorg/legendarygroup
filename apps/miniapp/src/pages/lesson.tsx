import { miniappMessages as t } from '@lg/i18n';
import { EmptyState } from '@lg/ui-tg';
import { useNavigate, useParams } from '@tanstack/react-router';
import { useState } from 'react';
import { useLessonAttendance, useMarkAttendance } from '../data/attendance.js';
import { editNote, lockedText } from '../data/attendance-window.js';
import { useClock } from '../data/deps.js';
import { useLessonGrades, useSaveGrades } from '../data/grades.js';
import { useLessonDays } from '../data/lesson-days.js';
import { QueryView } from '../data/query-view.js';
import { LessonDates, type LessonDatesProps } from '../screens/teacher/lesson-dates.js';
import { type LessonSaveInput, LessonView } from '../screens/teacher/lesson.js';
import type { LessonSaveResult } from '../screens/teacher/lesson-form.js';
import { useMe } from '../session/session.js';
import { ErrorNotice } from './notice.js';

/** Davomat, keyin baholar — ketma-ket; biri oflayn navbatga tushsa — xulosada «oflayn». */
function useSaveLesson(id: string) {
  const mark = useMarkAttendance(id);
  const grades = useSaveGrades(id);
  const save = async ({ marks, reason, ...rest }: LessonSaveInput): Promise<LessonSaveResult> => {
    const att = marks ? await mark.mutateAsync({ marks, ...(reason ? { reason } : {}) }) : null;
    const gr =
      rest.grades.length + rest.comments.length > 0 ? await grades.mutateAsync(rest) : null;
    return {
      quietUntil: att?.kind === 'saved' ? att.quietUntil : null,
      offline: att?.kind === 'queued' || gr === 'queued',
    };
  };
  const error = mark.error ?? grades.error;
  return { save, saving: mark.isPending || grades.isPending, error };
}

/** Darsdan guruh jurnaliga (natijalar PDF); ruxsat boʻlmasa — havolasiz. */
function useResultsLink() {
  const navigate = useNavigate();
  const { permissions } = useMe();
  const allowed = permissions.includes('results.view') && permissions.includes('group.view');
  return (groupId: string) =>
    allowed
      ? () => void navigate({ to: '/results/journal/$groupId', params: { groupId } })
      : undefined;
}

function useLessonData(id: string) {
  const att = useLessonAttendance(id);
  const grades = useLessonGrades(id);
  return { att, grades, ready: att.data !== undefined && grades.data !== undefined };
}
type LessonData = ReturnType<typeof useLessonData>;

/** Tanlangan kun ochilmadi (internet yoʻq yoki xato): sana qatori qoladi, boshqa kunga oʻtsa boʻladi. */
function DayNotOpened(p: { data: LessonData; groupName: string; dates: LessonDatesProps }) {
  const { att, grades } = p.data;
  const failed = att.data === undefined ? att : grades;
  return (
    <main className="flex flex-col gap-3 px-3.5 pt-3 pb-6 desk:px-0">
      <h1 className="px-1 text-2xl leading-tight font-bold tracking-tight break-words text-text">
        {p.groupName}
      </h1>
      <LessonDates {...p.dates} />
      {failed.fetchStatus === 'paused' ? (
        <EmptyState title={t.lessonDays.offline} hint={t.lessonDays.offlineHint} />
      ) : (
        <QueryView query={failed as typeof att}>{() => null}</QueryView>
      )}
    </main>
  );
}

const stuck = ({ ready, att, grades }: LessonData) =>
  !ready && [att, grades].some((q) => q.isError || (q.isPending && q.fetchStatus === 'paused'));

interface LessonScreenProps {
  id: string;
  /** Boshqa kun: tarix choʻzilmaydi — «Orqaga» avvalgi sahifaga qaytaradi. */
  onDay: (lessonId: string) => void;
  /** Ustoz: tezkor test; hali boʻlmagan darsga baho qoʻymaydi (BR-37). Xodimda — berilmaydi. */
  onQuickTest?: () => void;
}

/**
 * MT-02 dars: davomat va baho bitta ekranda, hamma rolda bir xil (T-217, T-566). `id` — tanlangan
 * kun, `shown` — ekrandagisi: yangisi toʻliq kelgandagina almashadi.
 */
export function LessonScreen({ id, onDay, onQuickTest }: LessonScreenProps) {
  const today = useClock().today();
  const teacher = onQuickTest !== undefined;
  const [shownId, setShownId] = useState(id);
  const target = useLessonData(id);
  const shown = useLessonData(shownId);
  const s = useSaveLesson(shownId);
  const results = useResultsLink();
  const days = useLessonDays(shown.att.data?.groupId);
  const lessons = days.data?.lessons ?? [];
  const picked = lessons.find((l) => l.id === id);
  // Shu guruhning kuni boʻlmasa (boshqa dars havolasi) — eskisi kutib turmaydi.
  if (id !== shownId && (target.ready || !picked)) setShownId(id);
  if (id !== shownId && picked && stuck(target))
    return (
      <DayNotOpened
        data={target}
        groupName={days.data?.groupName ?? ''}
        dates={{ lessons, open: picked, today, onOpen: onDay }}
      />
    );
  return (
    <QueryView query={shown.att} rows={8}>
      {(a) => (
        <QueryView query={shown.grades} rows={8}>
          {(gr) => (
            <>
              <ErrorNotice error={s.error} />
              <LessonView
                lesson={a.lesson}
                students={a.students}
                saved={a.saved}
                attendanceLocked={lockedText(a, today)}
                attendanceNote={editNote(a, today)}
                today={today}
                grades={gr}
                gradesLocked={teacher && gr.date > today}
                saving={s.saving}
                onSave={s.save}
                onResults={teacher && a.lesson.substitute ? undefined : results(a.groupId)}
                onQuickTest={a.lesson.substitute ? undefined : onQuickTest}
                dates={{ lessons, open: picked ?? a.day, onOpen: onDay }}
              />
            </>
          )}
        </QueryView>
      )}
    </QueryView>
  );
}

/** MT-02, ustoz va yordamchi. */
export function LessonPage() {
  const { id } = useParams({ from: '/lesson/$id' });
  const navigate = useNavigate();
  return (
    <LessonScreen
      id={id}
      onDay={(next) =>
        void navigate({
          to: '/lesson/$id',
          params: { id: next },
          replace: true,
          resetScroll: false,
        })
      }
      onQuickTest={() => void navigate({ to: '/lesson/$id/quick-test', params: { id } })}
    />
  );
}

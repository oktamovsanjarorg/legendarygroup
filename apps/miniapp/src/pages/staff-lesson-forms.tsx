import type { LessonDto } from '@lg/contracts';
import { miniappMessages as t } from '@lg/i18n';
import { useParams } from '@tanstack/react-router';
import { useClock } from '../data/deps.js';
import { QueryView } from '../data/query-view.js';
import { type LessonWhen, useLesson } from '../data/staff-calendar.js';
import { useStaffCall } from '../data/staff-call.js';
import { useGroup, useTeachers } from '../data/staff-groups.js';
import { useGroups, useRooms } from '../data/staff-org.js';
import { dayLabel } from '../screens/staff/calendar-week.js';
import { lessonTitle } from '../screens/staff/lesson-cancel.js';
import {
  ExtraLessonView,
  type LessonReplaceProps,
  LessonReplaceView,
  LessonWhenView,
} from '../screens/staff/lesson-forms.js';
import { ErrorNotice } from './notice.js';
import { names, useToLesson } from './staff-calendar.js';

const c = t.staffCalendar;

const later = (a: string, b: string) => (a > b ? a : b);
const initialWhen = (l: LessonDto, today: string): LessonWhen => ({
  date: later(l.date, today),
  startTime: l.startTime,
  endTime: l.endTime,
});

function WhenForm({ lesson, mode }: { lesson: LessonDto; mode: 'move' | 'makeup' }) {
  const toLesson = useToLesson();
  const today = useClock().today();
  const rooms = useRooms();
  const call = useStaffCall<LessonDto>();
  return (
    <>
      <ErrorNotice error={call.error ?? rooms.error} />
      <LessonWhenView
        mode={mode}
        subtitle={
          mode === 'move'
            ? lessonTitle(lesson)
            : c.makeupSub
                .replace('{group}', lesson.group.name)
                .replace('{day}', dayLabel(lesson.date))
        }
        initial={initialWhen(lesson, today)}
        today={today}
        rooms={rooms.data ?? []}
        saving={call.isPending}
        onSave={(when, reason) =>
          call.mutate(
            {
              path: `/lessons/${lesson.id}/${mode}`,
              body: mode === 'move' ? { ...when, reason } : when,
            },
            { onSuccess: (l) => toLesson(l.makeupLessonId ?? l.id) },
          )
        }
      />
    </>
  );
}

export function StaffLessonMovePage() {
  const { id } = useParams({ from: '/staff/lessons/$id/move' });
  return <QueryView query={useLesson(id)}>{(l) => <WhenForm lesson={l} mode="move" />}</QueryView>;
}

export function StaffLessonMakeupPage() {
  const { id } = useParams({ from: '/staff/lessons/$id/makeup' });
  return (
    <QueryView query={useLesson(id)}>{(l) => <WhenForm lesson={l} mode="makeup" />}</QueryView>
  );
}

function ReplaceForm(
  p: Pick<LessonReplaceProps, 'teachers' | 'rooms' | 'saving' | 'onSave'> & {
    lesson: LessonDto;
    error: unknown;
  },
) {
  const l = p.lesson;
  const group = useGroup(l.group.id);
  return (
    <>
      <ErrorNotice error={p.error} />
      <LessonReplaceView
        subtitle={lessonTitle(l)}
        teachers={p.teachers}
        rooms={p.rooms}
        ownTeacherId={group.data?.mainTeacher?.id ?? null}
        teacherId={l.isSubstitute ? (l.teacher?.id ?? null) : null}
        roomId={l.roomOverridden ? (l.room?.id ?? null) : null}
        saving={p.saving}
        onSave={p.onSave}
      />
    </>
  );
}

export function StaffLessonReplacePage() {
  const { id } = useParams({ from: '/staff/lessons/$id/replace' });
  const toLesson = useToLesson();
  const rooms = useRooms();
  const teachers = useTeachers();
  const call = useStaffCall();
  return (
    <QueryView query={useLesson(id)}>
      {(l) => (
        <ReplaceForm
          lesson={l}
          teachers={names(teachers.data)}
          rooms={rooms.data ?? []}
          error={call.error ?? rooms.error ?? teachers.error}
          saving={call.isPending}
          onSave={(body) =>
            call.mutate(
              { path: `/lessons/${id}`, method: 'PATCH', body },
              { onSuccess: () => toLesson(id) },
            )
          }
        />
      )}
    </QueryView>
  );
}

export function StaffLessonNewPage() {
  const toLesson = useToLesson();
  const today = useClock().today();
  const rooms = useRooms();
  const call = useStaffCall<LessonDto>();
  return (
    <QueryView query={useGroups()}>
      {(groups) => (
        <>
          <ErrorNotice error={call.error ?? rooms.error} />
          <ExtraLessonView
            groups={groups}
            rooms={rooms.data ?? []}
            initial={{ date: today, startTime: '', endTime: '' }}
            today={today}
            saving={call.isPending}
            onSave={(body) =>
              call.mutate({ path: '/lessons', body }, { onSuccess: (l) => toLesson(l.id) })
            }
          />
        </>
      )}
    </QueryView>
  );
}

import type { LessonDto } from '@lg/contracts';
import { miniappMessages as t } from '@lg/i18n';
import { useParams } from '@tanstack/react-router';
import { useState } from 'react';
import { useClock } from '../data/deps.js';
import { QueryView } from '../data/query-view.js';
import {
  type AnnForm,
  emptyAnn,
  useAudience,
  useSendStaffAnnouncement,
} from '../data/staff-announcements.js';
import { lessonOver, useLesson } from '../data/staff-calendar.js';
import { useStaffCall } from '../data/staff-call.js';
import {
  type CancelAudience,
  cancelText,
  LessonCancelView,
} from '../screens/staff/lesson-cancel.js';
import { useMe } from '../session/session.js';
import { ErrorNotice } from './notice.js';
import { useToLesson } from './staff-calendar.js';

const n = t.staffCalendar.notify;

/** Shu guruh oʻquvchi va ota-onalariga bitta eʼlon. */
const cancelAnn = (l: LessonDto): AnnForm => ({
  ...emptyAnn,
  targetType: 'group',
  groupIds: [l.group.id],
  title: n.subject,
  body: cancelText(l),
});

/** Kimga boradi: ruxsat, dars vaqti va botga ulanganlar soniga qarab. */
function useCancelAudience(l: LessonDto, form: AnnForm): CancelAudience {
  const me = useMe();
  const over = lessonOver(l, useClock().now());
  const allowed = me.permissions.includes('announcement.send');
  const q = useAudience(form, allowed && !over);
  if (!allowed) return { off: n.noRight };
  if (over) return { off: n.past };
  const count = q.data ? q.data.recipientCount - q.data.blockedCount : null;
  return count === 0 ? { off: n.nobody } : { count, failed: q.isError };
}

function CancelForm({ lesson }: { lesson: LessonDto }) {
  const toLesson = useToLesson();
  const call = useStaffCall();
  const send = useSendStaffAnnouncement();
  const [unsent, setUnsent] = useState(false);
  const form = cancelAnn(lesson);
  const audience = useCancelAudience(lesson, form);
  const tell = () =>
    send.mutate(
      { form, fileId: null },
      { onSuccess: () => toLesson(lesson.id), onError: () => setUnsent(true) },
    );
  return (
    <>
      <ErrorNotice error={call.error ?? send.error} />
      <LessonCancelView
        lesson={lesson}
        audience={audience}
        saving={call.isPending || send.isPending}
        unsent={unsent}
        onSave={({ notify, ...body }) =>
          call.mutate(
            { path: `/lessons/${lesson.id}/cancel`, body },
            { onSuccess: () => (notify ? tell() : toLesson(lesson.id)) },
          )
        }
        onResend={tell}
      />
    </>
  );
}

/** Darsni bekor qilish: avval dars, keyin xabar — xabar ketmasa ham dars bekor boʻlib qoladi. */
export function StaffLessonCancelPage() {
  const { id } = useParams({ from: '/staff/lessons/$id/cancel' });
  return <QueryView query={useLesson(id)}>{(l) => <CancelForm lesson={l} />}</QueryView>;
}

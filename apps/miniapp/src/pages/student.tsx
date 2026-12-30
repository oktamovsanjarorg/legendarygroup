import { miniappMessages as t } from '@lg/i18n';
import { errorText } from '@lg/ui-core';
import { useNavigate, useParams } from '@tanstack/react-router';
import { useState } from 'react';
import { QueryView } from '../data/query-view.js';
import { useAddComment, useStudentStats, useTeacherStudent } from '../data/student.js';
import { useStudentCodes } from '../data/titul-code.js';
import { CommentComposer } from '../screens/teacher/comment-composer.js';
import { StudentView } from '../screens/teacher/student.js';
import { useMe } from '../session/session.js';
import { StudentInviteSheet } from './invite.js';

const FROM = '/group/$groupId/student/$id';

interface SheetProps {
  name: string;
  studentId: string;
  lessonId: string;
  onClose: () => void;
}

/** Izoh oynasi: saqlansa yopiladi, xato boʻlsa — oynaning oʻzida. */
function CommentSheet(p: SheetProps) {
  const save = useAddComment(p.lessonId, p.studentId);
  return (
    <CommentComposer
      studentName={p.name}
      saving={save.isPending}
      onClose={p.onClose}
      error={
        save.isError && (
          <p role="alert" className="rounded-xl bg-danger-bg p-3 text-sm text-danger">
            {errorText(save.error)}
          </p>
        )
      }
      onSave={(text, visibility) =>
        save.mutate({ text, visibility }, { onSuccess: () => p.onClose() })
      }
    />
  );
}

/** MT-06 o'quvchi profili (T-114). Ota-ona telefoni ko'rsatilmaydi (Q-63). */
function TeacherStudent(p: {
  groupId: string;
  id: string;
  /** Eski izoh havolasidan kirilganda oyna ochiq turadi (shu darsga). */
  openLesson?: string;
  onSheetClose?: () => void;
}) {
  const { groupId, id } = p;
  const me = useMe();
  const navigate = useNavigate();
  const query = useTeacherStudent(groupId, id, me.id);
  const stats = useStudentStats(groupId, id);
  const code = useStudentCodes(id).data?.items[0]?.code;
  const [sheet, setSheet] = useState<'comment' | 'invite' | null>(p.openLesson ? 'comment' : null);
  const close = () => {
    setSheet(null);
    p.onSheetClose?.();
  };
  return (
    <QueryView query={query} empty={{ when: (d) => d === null, title: t.groups.empty }}>
      {(d) => {
        if (!d) return null;
        const lessonId = p.openLesson ?? d.lastLesson;
        return (
          <>
            <StudentView
              profile={d.profile}
              canComment={d.canComment}
              code={code}
              stats={stats}
              onInvite={() => setSheet('invite')}
              onReport={() =>
                void navigate({ to: '/results/student/$studentId', params: { studentId: id } })
              }
              onAddComment={() => setSheet('comment')}
            />
            {sheet === 'invite' && (
              <StudentInviteSheet id={id} name={d.profile.name} onClose={close} />
            )}
            {sheet === 'comment' && d.canComment && lessonId && (
              <CommentSheet
                name={d.profile.name}
                studentId={id}
                lessonId={lessonId}
                onClose={close}
              />
            )}
          </>
        );
      }}
    </QueryView>
  );
}

export function TeacherStudentPage() {
  const { groupId, id } = useParams({ from: FROM });
  return <TeacherStudent groupId={groupId} id={id} />;
}

export function TeacherCommentPage() {
  const { groupId, id, lessonId } = useParams({ from: `${FROM}/comment/$lessonId` });
  const navigate = useNavigate();
  return (
    <TeacherStudent
      groupId={groupId}
      id={id}
      openLesson={lessonId}
      onSheetClose={() => void navigate({ to: FROM, params: { groupId, id }, replace: true })}
    />
  );
}

import { miniappMessages as t } from '@lg/i18n';
import { errorText } from '@lg/ui-core';
import { ListItem, Section, ToneIcon } from '@lg/ui-tg';
import { useNavigate, useParams } from '@tanstack/react-router';
import { QrCode } from 'lucide-react';
import { useState } from 'react';
import { QueryView } from '../data/query-view.js';
import { useAddComment, useTeacherStudent } from '../data/student.js';
import { useStudentCodes } from '../data/titul-code.js';
import { TitulCodes } from '../screens/staff/titul-codes.js';
import { CommentComposer } from '../screens/teacher/comment-composer.js';
import { StudentView } from '../screens/teacher/student.js';
import { useMe } from '../session/session.js';
import { StudentInviteSheet } from './invite.js';

const FROM = '/group/$groupId/student/$id';

/** T-554: ustozning shu oʻquvchidagi kodi; bosilsa — guruh kodlari (oʻzgartirish oʻsha yerda). */
function OwnTitulCode({ groupId, id }: { groupId: string; id: string }) {
  const navigate = useNavigate();
  const codes = useStudentCodes(id);
  return (
    <TitulCodes
      items={codes.data?.items ?? []}
      onEdit={() => void navigate({ to: '/group/$id/codes', params: { id: groupId } })}
    />
  );
}

/** T-558: oʻquvchining oʻzi yoki ota-onasi uchun QR va havola. */
function InviteRow({ id, name }: { id: string; name: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Section>
        <ListItem
          before={<ToneIcon icon={QrCode} tone="violet" />}
          title={t.invites.title}
          subtitle={t.invites.rowHint}
          chevron
          onClick={() => setOpen(true)}
        />
      </Section>
      {open && <StudentInviteSheet id={id} name={name} onClose={() => setOpen(false)} />}
    </>
  );
}

/** MT-06 o'quvchi profili (T-114). Ota-ona telefoni ko'rsatilmaydi (Q-63). */
export function TeacherStudentPage() {
  const { groupId, id } = useParams({ from: FROM });
  const me = useMe();
  const navigate = useNavigate();
  const query = useTeacherStudent(groupId, id, me.id);
  return (
    <QueryView query={query} empty={{ when: (d) => d === null, title: t.groups.empty }}>
      {(d) =>
        d && (
          <StudentView
            profile={d.profile}
            canComment={d.canComment}
            titul={<OwnTitulCode groupId={groupId} id={id} />}
            invite={<InviteRow id={id} name={d.profile.name} />}
            onReport={() =>
              void navigate({ to: '/results/student/$studentId', params: { studentId: id } })
            }
            onAddComment={() =>
              d.lastLesson &&
              void navigate({
                to: '/group/$groupId/student/$id/comment/$lessonId',
                params: { groupId, id, lessonId: d.lastLesson },
              })
            }
          />
        )
      }
    </QueryView>
  );
}

export function TeacherCommentPage() {
  const { groupId, id, lessonId } = useParams({ from: `${FROM}/comment/$lessonId` });
  const me = useMe();
  const navigate = useNavigate();
  const query = useTeacherStudent(groupId, id, me.id);
  const save = useAddComment(lessonId, id);
  return (
    <QueryView query={query}>
      {(d) => (
        <>
          {save.isError && (
            <p role="alert" className="mx-4 mt-3 rounded-xl bg-danger-bg p-3 text-sm text-danger">
              {errorText(save.error)}
            </p>
          )}
          <CommentComposer
            studentName={d?.profile.name ?? ''}
            saving={save.isPending}
            onSave={(text, visibility) =>
              save.mutate(
                { text, visibility },
                { onSuccess: () => void navigate({ to: FROM, params: { groupId, id } }) },
              )
            }
          />
        </>
      )}
    </QueryView>
  );
}

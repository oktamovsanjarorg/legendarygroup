import { miniappMessages as t } from '@lg/i18n';
import { errorText } from '@lg/ui-core';
import { ForbiddenState } from '@lg/ui-tg';
import { useNavigate, useParams } from '@tanstack/react-router';
import { useState } from 'react';
import { useAnnouncementPreview, useSendAnnouncement } from '../data/announcements.js';
import { QueryView } from '../data/query-view.js';
import { useTeacherGroups } from '../data/teacher.js';
import type { TeacherGroup } from '../screens/teacher/groups.js';
import { AnnounceView } from '../screens/teacher/announce.js';
import { useMe } from '../session/session.js';
import { useOnline } from '../use-online.js';
import { useFilePicker } from './use-file-picker.js';

/** Eʼlonni faqat asosiy ustoz yuboradi (Q-62). */
export const announceGroups = (groups: readonly TeacherGroup[]) =>
  groups.filter((g) => g.role === 'main');

/** MT-10: guruh sahifada tanlanadi — yozilgan matn guruh almashganda ham qoladi. */
export function Announce({
  groups,
  initial,
}: {
  groups: readonly TeacherGroup[];
  initial: string;
}) {
  const [groupId, setGroupId] = useState(initial);
  const online = useOnline();
  const navigate = useNavigate();
  const preview = useAnnouncementPreview(groupId);
  const send = useSendAnnouncement(groupId);
  const picker = useFilePicker('announcement');
  const name = groups.find((g) => g.id === groupId)?.name ?? '';
  const onSend = (text: string) => {
    if (!online || send.isPending) return;
    send.mutate(
      {
        title: t.announce.groupTitle.replace('{group}', name),
        body: text,
        fileId: picker.fileId ?? undefined,
      },
      {
        onSuccess: () =>
          void navigate({ to: '/group/$id', params: { id: groupId }, replace: true }),
      },
    );
  };
  const error = send.error ?? preview.error;
  return (
    <>
      {picker.input}
      {error && (
        <p role="alert" className="mx-4 mt-3 rounded-xl bg-danger-bg p-3 text-sm text-danger">
          {errorText(error)}
        </p>
      )}
      <AnnounceView
        groups={groups}
        groupId={groupId}
        recipients={preview.data?.recipientCount ?? null}
        night={!!preview.data?.deliverAt}
        sending={send.isPending || picker.state.kind === 'uploading'}
        fileName={picker.state.kind === 'ready' ? picker.state.name : undefined}
        onGroup={setGroupId}
        onAttach={picker.open}
        onSend={onSend}
      />
    </>
  );
}

export function TeacherAnnouncePage() {
  const { id } = useParams({ from: '/group/$id/announce' });
  const navigate = useNavigate();
  const query = useTeacherGroups(useMe().id);
  return (
    <QueryView query={query}>
      {(groups) => {
        const mine = announceGroups(groups);
        if (!mine.some((g) => g.id === id))
          return <ForbiddenState onHome={() => void navigate({ to: '/' })} />;
        return <Announce key={id} groups={mine} initial={id} />;
      }}
    </QueryView>
  );
}

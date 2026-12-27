import { miniappMessages as t } from '@lg/i18n';
import { EmptyState } from '@lg/ui-tg';
import { useNavigate } from '@tanstack/react-router';
import { useEffect } from 'react';
import { QueryView } from '../data/query-view.js';
import { useTeacherGroups } from '../data/teacher.js';
import { GroupsView, type TeacherGroup } from '../screens/teacher/groups.js';
import { useMe } from '../session/session.js';

const TARGET = '/group/$id/announce';

/** Eʼlonni faqat asosiy ustoz yuboradi (Q-62). */
export const announceGroups = (groups: readonly TeacherGroup[]) =>
  groups.filter((g) => g.role === 'main');

function Picker({ groups }: { groups: readonly TeacherGroup[] }) {
  const navigate = useNavigate();
  const list = announceGroups(groups);
  const onlyId = list.length === 1 ? list[0]?.id : undefined;
  // Bitta guruh — tanlashsiz oʻsha guruhga; orqaga «Yana»ga qaytadi.
  useEffect(() => {
    if (onlyId) void navigate({ to: TARGET, params: { id: onlyId }, replace: true });
  }, [onlyId, navigate]);
  if (onlyId) return null;
  if (list.length === 0 && groups.length > 0)
    return <EmptyState title={t.pickGroup.announceEmpty} hint={t.pickGroup.announceEmptyHint} />;
  return (
    <GroupsView
      groups={list}
      onOpen={(g) => void navigate({ to: TARGET, params: { id: g.id } })}
      title={t.pickGroup.announce}
    />
  );
}

/** T-218: «Yana» → Eʼlon — avval guruh tanlanadi (bitta boʻlsa — toʻgʻridan-toʻgʻri). */
export function TeacherPickGroupPage() {
  const query = useTeacherGroups(useMe().id);
  return <QueryView query={query}>{(groups) => <Picker groups={groups} />}</QueryView>;
}

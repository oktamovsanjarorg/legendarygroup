import { miniappMessages as t } from '@lg/i18n';
import { EmptyState } from '@lg/ui-tg';
import { useNavigate, useParams } from '@tanstack/react-router';
import { useEffect } from 'react';
import { QueryView } from '../data/query-view.js';
import { useTeacherGroups } from '../data/teacher.js';
import { GroupsView, type TeacherGroup } from '../screens/teacher/groups.js';
import { useMe } from '../session/session.js';

export type PickAction = 'tests' | 'announce';

const TARGET = {
  tests: '/group/$id/tests',
  announce: '/group/$id/announce',
} as const;

/** Eʼlonni faqat asosiy ustoz yuboradi (Q-62); testlar — barcha oʻz guruhlari. */
export const pickable = (action: PickAction, groups: readonly TeacherGroup[]) =>
  action === 'announce' ? groups.filter((g) => g.role === 'main') : groups;

function Picker({ action, groups }: { action: PickAction; groups: readonly TeacherGroup[] }) {
  const navigate = useNavigate();
  const list = pickable(action, groups);
  const onlyId = list.length === 1 ? list[0]?.id : undefined;
  // Bitta guruh — tanlashsiz oʻsha guruhga; orqaga «Yana»ga qaytadi.
  useEffect(() => {
    if (onlyId) void navigate({ to: TARGET[action], params: { id: onlyId }, replace: true });
  }, [onlyId, action, navigate]);
  if (onlyId) return null;
  const open = (g: TeacherGroup) => void navigate({ to: TARGET[action], params: { id: g.id } });
  if (action === 'announce' && list.length === 0 && groups.length > 0) {
    return <EmptyState title={t.pickGroup.announceEmpty} hint={t.pickGroup.announceEmptyHint} />;
  }
  return <GroupsView groups={list} onOpen={open} title={t.pickGroup[action]} />;
}

/** T-218: «Yana» → Testlar / Eʼlon — avval guruh tanlanadi (bitta boʻlsa — toʻgʻridan-toʻgʻri). */
export function TeacherPickGroupPage() {
  const { action } = useParams({ from: '/pick/$action' });
  const me = useMe();
  const query = useTeacherGroups(me.id);
  const kind: PickAction = action === 'announce' ? 'announce' : 'tests';
  return (
    <QueryView query={query}>{(groups) => <Picker action={kind} groups={groups} />}</QueryView>
  );
}

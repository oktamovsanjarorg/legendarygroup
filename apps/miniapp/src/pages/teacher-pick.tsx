import { miniappMessages as t } from '@lg/i18n';
import { EmptyState } from '@lg/ui-tg';
import { QueryView } from '../data/query-view.js';
import { useTeacherGroups } from '../data/teacher.js';
import { useMe } from '../session/session.js';
import { Announce, announceGroups } from './teacher-announce.js';

/**
 * T-218: «Yana» → Eʼlon. Guruh tanlash alohida sahifa emas (T-623) — eʼlon sahifasining oʻzida,
 * birinchi asosiy guruh tayyor turadi.
 */
export function TeacherPickGroupPage() {
  const query = useTeacherGroups(useMe().id);
  return (
    <QueryView query={query}>
      {(groups) => {
        const mine = announceGroups(groups);
        const first = mine[0];
        return first ? (
          <Announce groups={mine} initial={first.id} />
        ) : (
          <EmptyState title={t.pickGroup.announceEmpty} hint={t.pickGroup.announceEmptyHint} />
        );
      }}
    </QueryView>
  );
}

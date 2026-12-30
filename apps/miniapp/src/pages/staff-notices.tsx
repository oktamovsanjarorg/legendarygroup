import { useHaptic } from '@lg/ui-tg';
import { QueryView } from '../data/query-view.js';
import { type NoticePatch, useSaveNotice } from '../data/staff-notices.js';
import { useSettings } from '../data/staff-settings.js';
import { NoticesView } from '../screens/staff/notices.js';
import { ErrorNotice } from './notice.js';

/** MS-32d «Kimga qanday xabar boradi» (T-568) — faqat `settings.manage` (server tekshiradi). */
export function StaffNoticesPage() {
  const save = useSaveNotice();
  const haptic = useHaptic();
  const put = (p: NoticePatch) => {
    haptic.selection();
    save.mutate(p, { onError: () => haptic.error() });
  };
  return (
    <QueryView query={useSettings()}>
      {({ notices }) => (
        <>
          <ErrorNotice error={save.error} />
          <NoticesView
            value={notices}
            onToggle={put}
            onDay={(weeklyReportDay) => put({ weeklyReportDay, previous: notices.weeklyReportDay })}
          />
        </>
      )}
    </QueryView>
  );
}

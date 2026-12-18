import { miniappMessages as t } from '@lg/i18n';
import { errorText } from '@lg/ui-core';
import { useHaptic } from '@lg/ui-tg';
import { QueryView } from '../data/query-view.js';
import { useNotifySettings, useSaveNotifySettings } from '../data/notify-settings.js';
import { type NotifyChange, NotifySettingsView } from '../screens/guardian/notify-settings.js';

/** C-04 ota-ona (T-266): «Koʻproq» → «Bildirishnomalar». */
export function GuardianNotifySettingsPage() {
  const query = useNotifySettings();
  const save = useSaveNotifySettings();
  const h = useHaptic();
  const onChange = (c: NotifyChange) => {
    h.selection();
    save.mutate({
      weeklyReportDay: c.weeklyReportDay,
      children: c.child
        ? [{ studentId: c.child.studentId, preferences: { [c.child.type]: c.child.enabled } }]
        : undefined,
    });
  };
  return (
    <QueryView
      query={query}
      empty={{ when: (d) => d.children.length === 0, title: t.notifySettings.empty }}
    >
      {(data) => (
        <>
          {save.isError && (
            <p role="alert" className="px-4 pt-3 text-sm text-danger">
              {errorText(save.error)}
            </p>
          )}
          <NotifySettingsView data={data} saving={save.isPending} onChange={onChange} />
        </>
      )}
    </QueryView>
  );
}

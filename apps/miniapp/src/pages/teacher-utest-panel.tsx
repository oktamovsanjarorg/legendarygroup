import type { TestDetailResponse } from '@lg/contracts';
import { errorText } from '@lg/ui-core';
import { useUtestSync } from '../data/tests.js';
import { UtestPanel } from '../screens/teacher/utest-panel.js';

/** MT-08 ustidagi utest bloki (T-198): yangilash faqat asosiy ustoz va e'lon qilinmagan testda. */
export function UtestPanelBlock(p: {
  test: TestDetailResponse;
  groupId: string;
  canManage: boolean;
}) {
  const sync = useUtestSync(p.test.id, p.groupId);
  return (
    <div className="px-2 pt-3">
      <UtestPanel
        code={p.test.externalCode ?? ''}
        link={p.test.externalLink}
        syncedAt={p.test.externalSyncedAt ? new Date(p.test.externalSyncedAt) : null}
        canRefresh={p.canManage && p.test.status === 'draft'}
        refreshing={sync.isPending}
        result={sync.data ?? null}
        onRefresh={() => sync.mutate()}
      />
      {sync.error && (
        <p role="alert" className="mx-2 mt-2 rounded-xl bg-danger-bg p-3 text-sm text-danger">
          {errorText(sync.error)}
        </p>
      )}
    </div>
  );
}

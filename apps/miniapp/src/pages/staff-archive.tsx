import { errorText } from '@lg/ui-core';
import { ErrorState, LoadingState } from '@lg/ui-tg';
import { useArchive, useRestore } from '../data/staff-archive.js';
import { ArchiveView } from '../screens/staff/archive.js';
import { useMe } from '../session/session.js';

/** T-605 «Arxiv»: oʻchirilganlarni qaytarish. */
export function StaffArchivePage() {
  const archive = useArchive(useMe().permissions);
  const restore = useRestore();
  if (archive.isPending) return <LoadingState />;
  if (archive.error)
    return <ErrorState message={errorText(archive.error)} onRetry={archive.refetch} />;
  return (
    <ArchiveView
      groups={archive.groups}
      error={restore.error ? errorText(restore.error) : undefined}
      busy={restore.isPending}
      onRestore={(kind, id) => restore.mutate({ kind, id })}
    />
  );
}

import { miniappMessages as t } from '@lg/i18n';
import { ListItem, Section, ToneIcon } from '@lg/ui-tg';
import { Archive, ArchiveRestore } from 'lucide-react';
import { useState } from 'react';
import { ConfirmSheet } from './kit.js';

const c = t.staffCourses;

export interface ArchiveProps {
  /** Yangi yozuvda — yoʻq. */
  archived?: boolean;
  onArchive?: () => void;
}

/** Arxivga oʻtkazish (tasdiq bilan) yoki qaytarish. */
export function ArchiveRow({ archived, onArchive }: ArchiveProps) {
  const [open, setOpen] = useState(false);
  if (!onArchive) return null;
  return (
    <>
      <Section>
        <ListItem
          before={
            <ToneIcon
              icon={archived ? ArchiveRestore : Archive}
              tone={archived ? 'green' : 'red'}
            />
          }
          title={archived ? c.restore : <span className="text-danger">{c.archive}</span>}
          subtitle={archived ? undefined : c.archiveHint}
          chevron
          onClick={() => (archived ? onArchive() : setOpen(true))}
        />
      </Section>
      <ConfirmSheet
        open={open}
        title={c.archive}
        action={c.archive}
        danger
        onClose={() => setOpen(false)}
        onConfirm={onArchive}
      >
        {c.archiveAsk}
      </ConfirmSheet>
    </>
  );
}

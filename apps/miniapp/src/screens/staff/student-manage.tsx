import { miniappMessages as t } from '@lg/i18n';
import { ActionSheet, Avatar, ListItem, Section, ToneIcon } from '@lg/ui-tg';
import { Archive, ArchiveRestore } from 'lucide-react';
import { useState } from 'react';
import type { ManageGroup, StudentManage } from '../../data/staff-student.js';
import { groupMark } from '../../data/student-card.js';
import { EmptyRow } from './form-kit.js';

const c = t.studentCard;
const h = t.studentHome;

export interface StudentManageProps {
  m: StudentManage;
  busy: boolean;
  /** A'zolik ekrani (MS-23a): koʻchirish, muzlatish, chegirma, chiqarish. */
  onOpen: (enrollmentId: string) => void;
  onEnroll?: () => void;
  onGuardian?: (guardianId: string) => void;
  onAddGuardian?: () => void;
  /** T-530 «Ketdi» (`m.leaveFrom` boʻlsa): oxirgi kun → chiqarish va arxiv. */
  onLeave?: (endDate: string) => void;
  today?: string;
  onArchive: () => void;
  onRestore: () => void;
}

/** MS-05 guruhlar (`student.manage` bo'lsa): guruhni bosish — a'zolik amallari. */
export function ManageGroups({
  m,
  onOpen,
  onEnroll,
}: Pick<StudentManageProps, 'm' | 'onOpen' | 'onEnroll'>) {
  const add = m.archived ? undefined : onEnroll;
  const empty = m.groups.length === 0;
  if (empty && !add) return null;
  return (
    <Section
      title={m.groups.length > 1 ? h.groups : h.group}
      action={add && { label: empty ? h.firstGroup : h.addGroup, onClick: add }}
    >
      {empty && <EmptyRow text={h.noGroup} />}
      {m.groups.map((g) => (
        <GroupRow key={g.enrollmentId} g={g} onOpen={onOpen} />
      ))}
    </Section>
  );
}

const GroupRow = (p: { g: ManageGroup; onOpen: (enrollmentId: string) => void }) => (
  <ListItem
    before={<Avatar name={p.g.name} text={groupMark(p.g.name)} />}
    title={p.g.name}
    subtitle={p.g.text}
    chevron
    onClick={() => p.onOpen(p.g.enrollmentId)}
  />
);

/** FR-STU-3: a'zolik tarixi. */
export function PastGroups({ m, onOpen }: Pick<StudentManageProps, 'm' | 'onOpen'>) {
  if (m.past.length === 0) return null;
  return (
    <Section title={t.staffProfile.pastGroups}>
      {m.past.map((g) => (
        <GroupRow key={g.enrollmentId} g={g} onOpen={onOpen} />
      ))}
    </Section>
  );
}

/** FR-STU-6: arxivlash (tasdiq — ActionSheet) yoki arxivdan chiqarish. Butunlay o'chirish yo'q (T-568). */
export function ArchiveSection(p: StudentManageProps) {
  const { m, busy, onArchive, onRestore } = p;
  const [confirm, setConfirm] = useState(false);
  if (m.archived)
    return (
      <Section>
        <ListItem
          before={<ToneIcon icon={ArchiveRestore} tone="blue" />}
          title={c.restore}
          onClick={busy ? undefined : onRestore}
        />
      </Section>
    );
  // T-530: guruhda oʻqiyapti — «Ketdi» chiqarib arxivlaydi, bloklangan qator kerak emas.
  if (m.leaveFrom !== null && p.onLeave) return null;
  return (
    <>
      <Section footer={m.canArchive ? undefined : c.archiveBlocked}>
        <ListItem
          before={<ToneIcon icon={Archive} tone={m.canArchive ? 'red' : 'slate'} />}
          title={
            <span className={m.canArchive ? 'text-danger' : 'text-text-muted'}>{c.archive}</span>
          }
          onClick={m.canArchive && !busy ? () => setConfirm(true) : undefined}
        />
      </Section>
      <ActionSheet
        open={confirm}
        title={c.archiveTitle}
        cancelLabel={c.cancel}
        onClose={() => setConfirm(false)}
        actions={[
          {
            label: c.archive,
            tone: 'danger',
            onSelect: () => {
              setConfirm(false);
              onArchive();
            },
          },
        ]}
      >
        <p className="px-4 pb-2 text-sm text-text-muted">{c.archiveText}</p>
      </ActionSheet>
    </>
  );
}

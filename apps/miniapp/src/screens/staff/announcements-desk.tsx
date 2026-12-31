import type { AnnouncementItem } from '@lg/contracts';
import { miniappMessages as t } from '@lg/i18n';
import {
  DataTable,
  type DeskColumn,
  DeskButton,
  DeskHeader,
  DeskPage,
  EmptyState,
  ToneIcon,
} from '@lg/ui-tg';
import { Clock, Megaphone, Plus } from 'lucide-react';

const c = t.staffAnn;
const h = t.deskPages.lists;

export interface AnnouncementsDeskProps {
  items: readonly AnnouncementItem[];
  note: (x: AnnouncementItem) => string;
  pending: (x: AnnouncementItem) => boolean;
  onOpen: (x: AnnouncementItem) => void;
  onAdd: () => void;
}

/** MS-15 kompyuterda. Server oxirgi 50 tasini beradi — tartib serverniki (yangisi tepada). */
export function AnnouncementsDesk(p: AnnouncementsDeskProps) {
  const columns: DeskColumn<AnnouncementItem>[] = [
    {
      key: 'title',
      head: h.subject,
      wrap: true,
      cell: (x) => (
        <span className="flex min-w-0 items-center gap-3">
          <ToneIcon
            icon={p.pending(x) ? Clock : Megaphone}
            tone={p.pending(x) ? 'amber' : x.status === 'cancelled' ? 'slate' : 'blue'}
          />
          <b className="min-w-0">{x.title}</b>
        </span>
      ),
    },
    { key: 'when', head: h.when, wrap: true, cell: p.note },
    {
      key: 'count',
      head: c.okLabel,
      align: 'right',
      cell: (x) =>
        x.status === 'completed' ? (
          <b className="tabular-nums">{`${x.sentCount}/${x.totalRecipients}`}</b>
        ) : (
          '—'
        ),
    },
  ];
  return (
    <DeskPage>
      <DeskHeader title={c.title}>
        <DeskButton icon={Plus} onClick={p.onAdd}>
          {c.add}
        </DeskButton>
      </DeskHeader>
      <DataTable
        label={c.title}
        columns={columns}
        rows={[...p.items.filter(p.pending), ...p.items.filter((x) => !p.pending(x))]}
        rowKey={(x) => x.id}
        onOpen={p.onOpen}
        flush
        empty={<EmptyState title={c.empty} hint={c.emptyHint} />}
      />
    </DeskPage>
  );
}

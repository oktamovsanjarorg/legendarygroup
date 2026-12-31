import { miniappMessages as t } from '@lg/i18n';
import {
  Avatar,
  DataTable,
  type DeskColumn,
  DeskBlock,
  DeskButton,
  DeskHeader,
  DeskPage,
  EmptyState,
  ListItem,
  Section,
  ToneIcon,
} from '@lg/ui-tg';
import { Archive, ArchiveRestore, Plus } from 'lucide-react';
import type { CatalogRow, CatalogViewProps } from './catalog.js';
import { STAFF_ICONS, toneOf } from './menu-icons.js';

const c = t.staffCourses;
const h = t.deskPages.lists;

/** Doiradagi belgi: «3-xona» → «3», «Matematika» → «Ma». */
export const mark = (name: string) =>
  /\d+/.exec(name)?.[0].slice(0, 2) ?? [...name].slice(0, 2).join('');

const name = (x: CatalogRow, colorKey?: string) => (
  <span className="flex min-w-0 items-center gap-3">
    <Avatar name={x.title} text={mark(x.title)} colorKey={colorKey ?? x.title} size="sm" />
    <b className="min-w-0">{x.title}</b>
  </span>
);

const courseColumns: DeskColumn<CatalogRow>[] = [
  { key: 'name', head: h.name, cell: (x) => name(x) },
  { key: 'info', head: h.duration, wrap: true, cell: (x) => x.subtitle },
  {
    key: 'price',
    head: h.price,
    align: 'right',
    cell: (x) => <b className="tabular-nums">{x.price}</b>,
  },
];

const roomColumns: DeskColumn<CatalogRow>[] = [
  { key: 'name', head: h.name, cell: (x) => name(x, c.roomsTitle) },
  { key: 'info', head: h.capacity, cell: (x) => x.subtitle },
];

function Tables(p: CatalogViewProps) {
  return (
    <div className="@container">
      <div className="grid items-start gap-4 @3xl:grid-cols-2">
        <DeskBlock title={c.courses}>
          <DataTable
            label={c.courses}
            columns={courseColumns}
            rows={p.courses}
            rowKey={(x) => x.id}
            onOpen={(x) => p.onCourse(x.id)}
            empty={<EmptyState title={c.empty} />}
          />
        </DeskBlock>
        <DeskBlock title={c.roomsTitle}>
          <DataTable
            label={c.roomsTitle}
            columns={roomColumns}
            rows={p.rooms}
            rowKey={(x) => x.id}
            onOpen={(x) => p.onRoom(x.id)}
            empty={<EmptyState title={c.emptyRooms} />}
          />
        </DeskBlock>
      </div>
    </div>
  );
}

/** MS-21 kompyuterda: kurslar va xonalar jadvalda, «qoʻshish» tepada; arxiv va bayramlar ostida. */
export function CatalogDesk(p: CatalogViewProps) {
  const active = p.filter === 'active';
  return (
    <DeskPage>
      <DeskHeader title={active ? c.title : c.archived}>
        {active && (
          <>
            <DeskButton icon={Plus} onClick={p.onAddCourse}>
              {c.add}
            </DeskButton>
            <DeskButton icon={Plus} soft onClick={p.onAddRoom}>
              {c.addRoom}
            </DeskButton>
          </>
        )}
      </DeskHeader>
      <Tables {...p} />
      <div className="max-w-md">
        <Section>
          <ListItem
            before={<ToneIcon icon={active ? Archive : ArchiveRestore} tone="slate" />}
            title={active ? c.archived : c.backToActive}
            chevron
            onClick={() => p.onFilter(active ? 'archived' : 'active')}
          />
          {active && p.onHolidays && (
            <ListItem
              before={<ToneIcon icon={STAFF_ICONS.holidays} tone={toneOf('holidays')} />}
              title={t.staffCalendar.holidays}
              subtitle={c.holidaysHint}
              chevron
              onClick={p.onHolidays}
            />
          )}
        </Section>
      </div>
    </DeskPage>
  );
}

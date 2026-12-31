import type { TeacherCodeRow } from '@lg/contracts';
import { miniappMessages as t } from '@lg/i18n';
import { Avatar, DataTable, type DeskColumn, useClientSort } from '@lg/ui-tg';
import type { ReactNode } from 'react';

const c = t.codes;

interface Props {
  rows: readonly TeacherCodeRow[];
  input: (row: TeacherCodeRow) => ReactNode;
  note: (row: TeacherCodeRow) => string | undefined;
}

/** Kompyuterda titul kodlari jadvali: ism boʻyicha tartiblanadi, kod shu yerda yoziladi. */
export function CodesTable({ rows, input, note }: Props) {
  const table = useClientSort(rows, (r, key) => (key === 'code' ? (r.code ?? 0) : r.fullName));
  const columns: DeskColumn<TeacherCodeRow>[] = [
    {
      key: 'name',
      head: t.deskTables.student,
      sort: 'asc',
      cell: (r) => (
        <span className="flex min-w-0 items-center gap-3">
          <Avatar name={r.fullName} size="sm" />
          <span className="min-w-0 text-base font-semibold">{r.fullName}</span>
        </span>
      ),
    },
    {
      key: 'note',
      head: t.deskPages.lists.state,
      from: 'sm',
      cell: (r) => <span className="text-sm text-text-muted">{note(r)}</span>,
    },
    { key: 'code', head: t.deskPages.lists.code, sort: 'asc', align: 'right', cell: input },
  ];
  return (
    <div className="max-w-3xl">
      <DataTable
        label={c.title}
        columns={columns}
        rows={table.rows}
        rowKey={(r) => r.studentId}
        sort={table.sort}
        onSort={table.onSort}
        flush
      />
      <p className="mt-2 px-1 text-sm text-text-muted">{c.hint}</p>
    </div>
  );
}

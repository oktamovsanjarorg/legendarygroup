import { formatMoney, formatPeriod, miniappMessages as t, reportMessages as r } from '@lg/i18n';
import { Bar, barTone, DataTable, type DeskColumn, useClientSort } from '@lg/ui-tg';
import type {
  CellValue,
  ReportColumn,
  ReportTable,
  ReportTableRow,
} from '../../data/report-tables.js';
import { pct } from '../../data/staff-reports.js';

const d = t.deskPages.report;
const EMPTY = <span className="text-text-muted">—</span>;

/** Ulush chizigʻi: uzunligi eng katta qatorga nisbatan, foizi — jamiga. */
function Share(p: { value: bigint; max: bigint; total: bigint; index: number }) {
  const of = (whole: bigint) => (whole > 0n ? Number((p.value * 100n) / whole) : 0);
  return (
    <span className="flex min-w-24 items-center gap-3">
      <span className="min-w-0 flex-1">
        <Bar percent={of(p.max)} tone={barTone(p.index)} />
      </span>
      <span className="w-10 shrink-0 text-right text-sm text-text-muted tabular-nums">
        {of(p.total)}%
      </span>
    </span>
  );
}

const FORMAT: Record<Exclude<ReportColumn['kind'], 'share'>, (v: CellValue) => string> = {
  text: (v) => String(v),
  int: (v) => String(v),
  money: (v) => formatMoney(BigInt(v ?? 0), { withCurrency: false }),
  bp: (v) => pct(Number(v)),
  period: (v) => (/^\d{4}-\d{2}$/.test(String(v)) ? formatPeriod(String(v)) : String(v)),
  days: (v) => (Number(v) > 0 ? d.days.replace('{n}', String(v)) : t.staffReports.notDue),
};

const NUMERIC: ReadonlySet<ReportColumn['kind']> = new Set(['int', 'money', 'bp', 'days']);

function column(c: ReportColumn, i: number, table: ReportTable): DeskColumn<ReportTableRow> {
  const base = {
    key: c.key,
    head: c.head,
    ...(c.from ? { from: c.from } : {}),
    ...(NUMERIC.has(c.kind) ? { align: 'right' as const } : {}),
  };
  if (c.kind === 'share') {
    const values = table.rows.map((x) => BigInt(x.cells[c.of ?? c.key] ?? 0));
    const max = values.reduce((m, v) => (v > m ? v : m), 0n);
    const total = values.reduce((s, v) => s + v, 0n);
    const colors = new Map(table.rows.map((x, n) => [x.id, n]));
    return {
      ...base,
      cell: (x) => (
        <Share
          value={BigInt(x.cells[c.of ?? c.key] ?? 0)}
          max={max}
          total={total}
          index={colors.get(x.id) ?? 0}
        />
      ),
    };
  }
  const format = FORMAT[c.kind];
  return {
    ...base,
    // Ustun tor joyda yashirinsa, qiymati nom ostida chiqadi.
    below: (x) => {
      const v = x.cells[c.key] ?? null;
      if (v === null) return null;
      // «Muddati kelmagan» oʻzi toʻliq gap — oldiga ustun nomi qoʻyilmaydi.
      return c.kind === 'days' && Number(v) === 0 ? format(v) : `${c.head}: ${format(v)}`;
    },
    sort: c.kind === 'text' ? 'asc' : 'desc',
    wrap: c.kind === 'text' || c.kind === 'period',
    cell: (x) => {
      const v = x.cells[c.key] ?? null;
      if (v === null) return EMPTY;
      const text = format(v);
      return i === 0 || c.kind === 'money' ? (
        <b className="text-base tabular-nums">{text}</b>
      ) : (
        <span className="tabular-nums">{text}</span>
      );
    },
  };
}

/** Hisobot kompyuterda: har son oʻz ustunida, ustun nomi bosilsa tartiblanadi (roʻyxat toʻliq). */
export function ReportTableView(p: {
  label: string;
  table: ReportTable;
  onStudent: (id: string) => void;
  /** Boʻsh boʻlsa — ixcham bitta qator. */
  emptyText?: string;
}) {
  const { table } = p;
  const sorted = useClientSort(table.rows, (x, key) => x.cells[key], table.sort ?? null);
  const students = table.rows.some((x) => x.studentId);
  return (
    <DataTable
      label={p.label}
      columns={table.columns.map((c, i) => column(c, i, table))}
      rows={sorted.rows}
      rowKey={(x) => x.id}
      sort={sorted.sort}
      onSort={sorted.onSort}
      onOpen={students ? (x) => x.studentId && p.onStudent(x.studentId) : undefined}
      flush
      empty={<p className="px-4 py-6 text-center text-text-muted">{p.emptyText ?? r.empty}</p>}
    />
  );
}

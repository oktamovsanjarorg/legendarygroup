import { ArrowDown, ArrowUp, ChevronsUpDown } from 'lucide-react';
import type { ReactNode } from 'react';

export type SortDir = 'asc' | 'desc';
export interface SortState {
  key: string;
  dir: SortDir;
}

/** Jadval shu kenglikdan tor bo'lsa ustun yashirinadi (ekran emas, jadvalning o'z eni). */
export type ColumnFrom = 'sm' | 'md' | 'lg' | 'xl';

export interface DeskColumn<T> {
  key: string;
  head: string;
  /** Sarlavha matn boʻlmasa (kunlar qatori). */
  headNode?: ReactNode;
  cell: (row: T) => ReactNode;
  align?: 'right' | 'center';
  /** Ustun nomi bosilsa tartiblanadi; birinchi bosishdagi yo'nalish. */
  sort?: SortDir;
  from?: ColumnFrom;
  /** Ustun yashirinsa ma'lumot yo'qolmasin: birinchi ustun ostida shu chiqadi. */
  below?: (row: T) => ReactNode;
  /** Ichida tugma bor: bosilsa qator ochilmaydi. */
  action?: boolean;
  /** Ustun matni keyingi qatorga o'tishi mumkin (guruh, sabab). */
  wrap?: boolean;
}

// Tailwind sinflari to'liq yozilishi shart.
const SHOW: Record<ColumnFrom, string> = {
  sm: 'hidden @min-[560px]:table-cell',
  md: 'hidden @min-[700px]:table-cell',
  lg: 'hidden @min-[860px]:table-cell',
  xl: 'hidden @min-[1020px]:table-cell',
};
const HIDE: Record<ColumnFrom, string> = {
  sm: '@min-[560px]:hidden',
  md: '@min-[700px]:hidden',
  lg: '@min-[860px]:hidden',
  xl: '@min-[1020px]:hidden',
};

const ALIGN = { right: 'text-right', center: 'text-center', left: 'text-left' } as const;
const PAD = 'px-3 first:pl-4 last:pr-4';

const LOOK = {
  asc: { Icon: ArrowUp, aria: 'ascending' },
  desc: { Icon: ArrowDown, aria: 'descending' },
  off: { Icon: ChevronsUpDown, aria: 'none' },
} as const;

/** Keyingi tartib: boshqa ustun — o'z yo'nalishidan, o'sha ustun — teskari. */
export function nextSort(now: SortState | null, key: string, first: SortDir): SortState {
  if (now?.key !== key) return { key, dir: first };
  return { key, dir: now.dir === 'asc' ? 'desc' : 'asc' };
}

function Head<T>(p: {
  c: DeskColumn<T>;
  sort: SortState | null;
  onSort: ((s: SortState) => void) | undefined;
}) {
  const { c, sort } = p;
  const on = sort?.key === c.key ? sort.dir : null;
  const look = LOOK[on ?? 'off'];
  const box = `h-11 text-sm font-medium whitespace-nowrap text-text-muted ${PAD} ${ALIGN[c.align ?? 'left']} ${c.from ? SHOW[c.from] : ''}`;
  const first = c.sort;
  if (!first || !p.onSort)
    return (
      <th scope="col" className={box}>
        {c.headNode ?? c.head}
      </th>
    );
  return (
    <th scope="col" aria-sort={look.aria} className={box}>
      <button
        type="button"
        onClick={() => p.onSort?.(nextSort(sort, c.key, first))}
        className={`inline-flex min-h-9 items-center gap-1 rounded-md hover:text-text ${on ? 'font-semibold text-link' : ''}`}
      >
        {c.head}
        <look.Icon className={`size-3.5 ${on ? '' : 'opacity-60'}`} aria-hidden />
      </button>
    </th>
  );
}

interface TableProps<T> {
  /** Ekran o'quvchisi uchun jadval nomi. */
  label: string;
  columns: readonly DeskColumn<T>[];
  rows: readonly T[];
  rowKey: (row: T) => string;
  sort?: SortState | null;
  onSort?: (s: SortState) => void;
  onOpen?: ((row: T) => void) | undefined;
  selectedKey?: string | undefined;
  /** Qator ostidagi butun en (bo'sh holat). */
  empty?: ReactNode;
  /** Birinchi ustunda rasm yoʻq — ustun ostidagi maʼlumot surilmaydi. */
  flush?: boolean;
  /** «Jami» qatori: ustun kaliti → qiymat; birinchi ustunniki — yozuv. */
  foot?: Readonly<Record<string, ReactNode>> | undefined;
}

function Lead<T>(p: {
  c: DeskColumn<T>;
  hidden: readonly DeskColumn<T>[];
  row: T;
  clickable: boolean;
  flush: boolean | undefined;
}) {
  const main = p.c.cell(p.row);
  return (
    <span className="flex min-w-0 flex-col items-start gap-0.5">
      {p.clickable ? (
        // Bosish qatorga ko'tariladi — klaviaturada ham qator shu tugma bilan ochiladi.
        <button type="button" className="max-w-full rounded-lg text-left">
          {main}
        </button>
      ) : (
        main
      )}
      {p.hidden.map((c) => {
        const extra = c.below?.(p.row);
        return extra && c.from ? (
          <span
            key={c.key}
            className={`text-sm text-text-muted ${p.flush ? '' : 'pl-12'} ${HIDE[c.from]}`}
          >
            {extra}
          </span>
        ) : null;
      })}
    </span>
  );
}

function Foot<T>({ p }: { p: TableProps<T> }) {
  if (!p.foot || p.rows.length === 0) return null;
  return (
    <tfoot>
      <tr className="border-t border-border bg-surface/60">
        {p.columns.map((c) => (
          <td
            key={c.key}
            className={`h-12 text-[15px] font-bold text-text tabular-nums ${PAD} ${ALIGN[c.align ?? 'left']} ${c.from ? SHOW[c.from] : ''}`}
          >
            {p.foot?.[c.key]}
          </td>
        ))}
      </tr>
    </tfoot>
  );
}

function Row<T>({ p, row }: { p: TableProps<T>; row: T }) {
  const selected = p.rowKey(row) === p.selectedKey;
  const hidden = p.columns.filter((c) => c.from && c.below);
  const open = p.onOpen;
  return (
    <tr
      aria-current={selected || undefined}
      onClick={open && (() => open(row))}
      className={`border-border/70 not-last:border-b hover:bg-primary/5 ${open ? 'cursor-pointer' : ''} ${selected ? 'bg-primary/10' : ''}`}
    >
      {p.columns.map((c, i) => (
        <td
          key={c.key}
          onClick={c.action ? (e) => e.stopPropagation() : undefined}
          className={`h-14 py-1.5 text-[15px] text-text ${PAD} ${ALIGN[c.align ?? 'left']} ${c.from ? SHOW[c.from] : ''} ${i === 0 || c.wrap ? '[overflow-wrap:anywhere]' : 'whitespace-nowrap'}`}
        >
          {i === 0 ? (
            <Lead c={c} hidden={hidden} row={row} clickable={!!open} flush={p.flush} />
          ) : (
            c.cell(row)
          )}
        </td>
      ))}
    </tr>
  );
}

/**
 * Kompyuterdagi bitta umumiy jadval: ustun nomi bosib tartiblanadi (tartibni chaqiruvchi beradi —
 * serverdan yoki to'liq ro'yxatdan), qator bosilsa ochiladi, tor joyda ustunlar yig'iladi.
 * Yonga surilmaydi.
 */
export function DataTable<T>(p: TableProps<T>) {
  return (
    <div className="@container overflow-hidden rounded-[18px] border border-border bg-bg">
      <table aria-label={p.label} className="w-full border-collapse">
        <thead>
          <tr className="border-b border-border bg-surface/60">
            {p.columns.map((c) => (
              <Head key={c.key} c={c} sort={p.sort ?? null} onSort={p.onSort} />
            ))}
          </tr>
        </thead>
        <tbody>
          {p.rows.map((row) => (
            <Row key={p.rowKey(row)} p={p} row={row} />
          ))}
        </tbody>
        <Foot p={p} />
      </table>
      {p.rows.length === 0 && p.empty}
    </div>
  );
}

import { compareUz } from '@lg/i18n';
import { useState } from 'react';
import type { SortState } from './desk-table.js';

export type SortValue = string | number | bigint | null | undefined;

const isText = (x: SortValue): x is string => typeof x === 'string';

/** Qiymati yoʻq qator yoʻnalishdan qatʼi nazar oxirida. */
export function compareValues(a: SortValue, b: SortValue, dir: SortState['dir']): number {
  if (a === null || a === undefined) return b === null || b === undefined ? 0 : 1;
  if (b === null || b === undefined) return -1;
  const sign = dir === 'asc' ? 1 : -1;
  if (isText(a) || isText(b)) return sign * compareUz(String(a), String(b));
  return sign * (a < b ? -1 : a > b ? 1 : 0);
}

/**
 * Toʻliq yuklangan roʻyxatni brauzerda tartiblash (sahifalanadigan roʻyxatda tartib serverdan
 * keladi). `start` yoʻq — server tartibi.
 */
export function useClientSort<T>(
  rows: readonly T[],
  valueOf: (row: T, key: string) => SortValue,
  start: SortState | null = null,
) {
  const [sort, setSort] = useState<SortState | null>(start);
  const sorted = sort
    ? [...rows].sort((a, b) => compareValues(valueOf(a, sort.key), valueOf(b, sort.key), sort.dir))
    : rows;
  return { sort, onSort: setSort, rows: sorted };
}

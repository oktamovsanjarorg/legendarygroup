import { createHash } from 'node:crypto';
import { parseScoreText } from '@lg/contracts';
import type { Grid, GridCell } from '../score-file/index.js';

type PackedCell = string | number;
export interface PackedGrid {
  name: string;
  rows: PackedCell[][];
}

/** Son — son, matn — matn: `imports.mapping` da ixcham turadi. */
const packCell = (c: GridCell): PackedCell =>
  c.num !== null && String(Number(c.text)) === c.text ? Number(c.text) : c.text;

const unpackCell = (v: PackedCell): GridCell =>
  typeof v === 'number'
    ? { text: String(v), num: Math.round(v * 1000) / 1000 }
    : { text: v, num: parseScoreText(v) };

export const packGrids = (grids: readonly Grid[]): PackedGrid[] =>
  grids.map((g) => ({ name: g.name, rows: g.rows.map((r) => r.map(packCell)) }));

export const unpackGrids = (grids: readonly PackedGrid[]): Grid[] =>
  grids.map((g) => ({
    name: g.name,
    rows: g.rows.map((r) => r.map(unpackCell)),
    width: Math.max(0, ...g.rows.map((r) => r.length)),
  }));

/** Mazmun boʻyicha: fayl nomi yoki qayta saqlangani farq qilmaydi. */
export const contentHash = (grids: readonly PackedGrid[]): string =>
  createHash('sha256').update(JSON.stringify(grids)).digest('hex');

import { formatMoney } from '@lg/i18n';

/**
 * Eksport hujjati (T-210): bitta model — PDF va Excel. Hisobot moduli faqat shu modelni
 * to'ldiradi; ko'rinish (shrift, rang, sahifalash, ustun bo'linishi) — rendererlarda.
 */

/** Katak rangi: yaxshi (yashil), ogohlantirish (sariq), yomon (qizil), xira, urg'u (ko'k). */
export type Tone = 'good' | 'warn' | 'bad' | 'muted' | 'accent';

export type Scalar = string | number | bigint | null;

export interface RichCell {
  v: Scalar;
  tone?: Tone;
  bold?: boolean;
}

export type Cell = Scalar | RichCell;

/**
 * - `money` — `bigint` so'm (Excel'da son, `#,##0`);
 * - `percent` — foiz birligida son (`85.3` → «85,3%», Excel'da `0.853`);
 * - `decimal` — bir xonali kasr (o'rtacha baho);
 * - `score` — test bali: butun yoki kasrli (`15,5`), yaxlitlanmaydi;
 * - `mark` — qisqa belgi (davomat «✓», baho «5»), markazda.
 */
export type ColumnKind = 'text' | 'int' | 'decimal' | 'score' | 'money' | 'percent' | 'mark';

export interface Column {
  label: string;
  kind?: ColumnKind;
}

export interface Sheet {
  /** Excel varag'i nomi (≤ 31 belgi bo'lib qisqaradi). */
  name: string;
  /** PDF'dagi bo'lim sarlavhasi; yo'q bo'lsa — `name`. */
  title?: string;
  columns: Column[];
  rows: Cell[][];
  total?: Cell[];
  /** Chapdagi qotirilgan ustunlar soni: Excel'da freeze, PDF bo'linganda har bo'lakda takrorlanadi. */
  fixed?: number;
  /** Jadval ostidagi izoh. */
  note?: string;
}

export interface Kpi {
  label: string;
  value: string;
  tone?: Tone;
}

export interface LegendItem {
  mark: string;
  label: string;
  tone?: Tone;
}

export interface ExportDoc {
  title: string;
  subtitle: string;
  kpis?: Kpi[];
  sheets: Sheet[];
  legend?: LegendItem[];
  /** `auto` — ustunlar ko'p bo'lsa albom (landscape). */
  orientation?: 'portrait' | 'landscape' | 'auto';
}

/** Rendererlar uchun umumiy ma'lumot: markaz nomi va tayyorlangan vaqt (tayyor matn). */
export interface ExportContext {
  org: string;
  /** `Clock` bo'yicha hozir (Excel metadata). */
  now: Date;
  generatedAt: string;
}

export function isRich(cell: Cell): cell is RichCell {
  return cell !== null && typeof cell === 'object';
}

export const valueOf = (cell: Cell | undefined): Scalar =>
  cell === undefined ? null : isRich(cell) ? cell.v : cell;

export const toneOf = (cell: Cell | undefined): Tone | undefined =>
  cell !== undefined && isRich(cell) ? cell.tone : undefined;

/** O'zbekcha o'nlik vergul bilan: `4.5` → «4,5». */
export const decimalText = (n: number, digits = 1): string =>
  n.toFixed(digits).replace(/\.0+$/, '').replace('.', ',');

/** Katak matni (PDF va ekran uchun): ustun turiga qarab. */
export function cellText(cell: Cell | undefined, kind: ColumnKind = 'text'): string {
  const v = valueOf(cell);
  if (v === null) return '';
  if (typeof v === 'bigint') return formatMoney(v, { withCurrency: false });
  if (typeof v === 'string') return v;
  if (kind === 'percent') return `${decimalText(v)}%`;
  if (kind === 'decimal') return decimalText(v);
  if (kind === 'score') return String(v).replace('.', ',');
  return String(v);
}

/** Son ustunlari o'ngga, belgi — markazga, matn — chapga. */
export function alignOf(kind: ColumnKind = 'text'): 'left' | 'right' | 'center' {
  if (kind === 'mark') return 'center';
  return kind === 'text' ? 'left' : 'right';
}

/** Foiz → rang (davomat, natija): ≥ 85 yashil, ≥ 60 sariq, aks holda qizil. */
export function percentTone(p: number | null, good = 85, warn = 60): Tone | undefined {
  if (p === null) return undefined;
  if (p >= good) return 'good';
  return p >= warn ? 'warn' : 'bad';
}

/** Fayl nomi: lotin harf, raqam, `-`; o'zbek belgilari soddalashadi. */
export function fileSlug(text: string): string {
  return (
    text
      .normalize('NFKD')
      .replace(/[ʻʼ'`‘’]/g, '')
      .replace(/[^\w\s-]/g, '')
      .trim()
      .replace(/[\s_]+/g, '-')
      .toLowerCase()
      .slice(0, 60) || 'hisobot'
  );
}

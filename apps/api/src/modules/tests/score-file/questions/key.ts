import { latinText, normalizeChoice, parseAnswerRow } from '@lg/domain';
import { at, type Grid, type GridCell } from '../grid.js';
import type { QuestionLayout } from './layout.js';

const LABEL =
  /^(?:togri javob\w*|kalit\w*|(?:answer )?keys?|klyuch\w*|correct(?: answers?)?|javoblar kaliti)(?: ([a-z]|\d{1,2}))?(?: variant)?$/;
const FIRST_CELLS = 6;

/** Qator — kalit («Kalit», «Kalit B», «Toʻgʻri javob»): variant nomi (yozilmagan boʻlsa — boʻsh satr); aks holda `null`. */
export function keyLabel(row: readonly GridCell[]): string | null {
  for (const c of row.slice(0, FIRST_CELLS)) {
    const m = c.num === null ? LABEL.exec(latinText(c.text)) : null;
    if (m) return m[1] ?? '';
  }
  return null;
}

export const variantName = (c: GridCell): string => latinText(c.text);

type Letters = (string | null)[];
const whole = (l: Letters): l is string[] => l.length > 0 && l.every((x) => x !== null);

function rowLetters(row: readonly GridCell[], l: QuestionLayout, count: number): Letters {
  if (l.line !== null) return parseAnswerRow(at(row, l.line).text, count, 6).letters;
  const cols = l.cols.value ?? l.cols.options ?? [];
  return cols.map((c) => normalizeChoice(at(row, c).text));
}

/** Ism qatorlari orasidagi kalitlar: variant → harflar. */
export function keyRows(
  grid: Grid,
  l: QuestionLayout,
  o: { count: number; variant: number | null },
): Map<string, string[]> {
  const out = new Map<string, string[]>();
  for (const row of grid.rows) {
    const label = keyLabel(row);
    if (label === null) continue;
    const name = label || (o.variant === null ? '' : variantName(at(row, o.variant)));
    const letters = rowLetters(row, l, o.count);
    if (whole(letters)) out.set(name, letters);
  }
  return out;
}

/** Alohida «Kalit» varagʻi: «savol raqami | harf» qatorlari. */
export function keySheet(grids: readonly Grid[], count: number): string[] | null {
  const sheet = grids.find((g) => /^(kalit|key|klyuch|togri javob)/.test(latinText(g.name)));
  if (!sheet) return null;
  const out: Letters = Array.from({ length: count }, () => null);
  for (const row of sheet.rows)
    row.forEach((c, i) => {
      const letter = normalizeChoice(at(row, i + 1).num === null ? at(row, i + 1).text : '');
      if (c.num !== null && letter && c.num >= 1 && c.num <= count) out[c.num - 1] ??= letter;
    });
  return whole(out) ? out : null;
}

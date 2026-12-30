import type { InvoiceLine } from '@lg/contracts';

/** Server yozgan qator nomi: «9-A matematika oylik toʻlovi (2026-12)». */
const TUITION = /^(.*) oylik toʻlovi \(\d{4}-\d{2}\)(.*)$/;
const PENALTY = /^Jarima:\s*(.*)$/;

export type LineText =
  | { kind: 'tuition'; group: string; note: string }
  | { kind: 'penalty'; missed: boolean; note: string }
  | { kind: 'other'; text: string };

export function lineText(l: Pick<InvoiceLine, 'kind' | 'description'>): LineText {
  const tuition = l.kind === 'tuition' ? TUITION.exec(l.description) : null;
  if (tuition) {
    const [, group = '', note = ''] = tuition;
    return { kind: 'tuition', group, note: note.replace(/^[;\s]+/, '') };
  }
  if (l.kind === 'penalty') {
    const note = PENALTY.exec(l.description)?.[1] ?? l.description;
    return { kind: 'penalty', missed: /sababsiz|dars/i.test(note), note };
  }
  return { kind: 'other', text: l.description };
}

/** Hisob boʻyicha hali toʻlanmagani. */
export function invoiceDue(i: { total: string; lines: readonly InvoiceLine[] }): bigint {
  const paid = i.lines.reduce((sum, l) => sum + BigInt(l.paid ?? '0'), 0n);
  const due = BigInt(i.total) - paid;
  return due > 0n ? due : 0n;
}

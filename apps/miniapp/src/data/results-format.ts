import {
  ATTENTION_RULES,
  type AttentionReason,
  type JournalMark,
  type ResultsSummary,
} from '@lg/contracts';
import { resultsMessages as t } from '@lg/i18n';

/** «Natijalar» ekranlari uchun matn va rang (T-214) — fayldagi bilan bir xil qoida. */

/** O'nlik vergul bilan: `4.5` → «4,5». */
export const decimalText = (n: number): string =>
  n.toFixed(1).replace(/\.0$/, '').replace('.', ',');

export const pctText = (v: number | null): string => (v === null ? '—' : `${decimalText(v)}%`);

export type Tone = 'default' | 'warning' | 'danger';

/** Davomat: < 75% — qizil, < 90% — sariq. */
export const attendanceTone = (v: number | null): Tone =>
  v === null || v >= 90 ? 'default' : v >= ATTENTION_RULES.attendancePct ? 'warning' : 'danger';

/** Natija (uyga vazifa, test): < 50% — qizil, < 80% — sariq. */
export const scoreTone = (v: number | null): Tone =>
  v === null || v >= 80 ? 'default' : v >= ATTENTION_RULES.testPct ? 'warning' : 'danger';

export const fill = (text: string, v: Record<string, string | number>): string =>
  Object.entries(v).reduce((s, [k, x]) => s.replace(`{${k}}`, String(x)), text);

export const reasonsText = (rs: readonly AttentionReason[]): string =>
  rs.map((r) => t.reasons[r]).join(' · ');

/** Jurnal belgisi: «✓ 5 (4)» — davomat, uyga vazifa, qavsda faollik. */
export function markText(c: JournalMark): string {
  const parts: string[] = [];
  if (c.att) parts.push(t.marks[c.att]);
  if (c.hw !== null) parts.push(String(c.hw));
  if (c.act !== null) parts.push(`(${c.act})`);
  return parts.join(' ') || '—';
}

/** E'tibor sabablari — serverdagi qoida bilan bir xil manba (`ATTENTION_RULES`). */
export function attentionReasons(s: ResultsSummary): AttentionReason[] {
  const out: AttentionReason[] = [];
  if (s.attendancePct !== null && s.attendancePct < ATTENTION_RULES.attendancePct)
    out.push('attendance');
  if (s.homework.missing >= ATTENTION_RULES.homeworkMissing) out.push('homework');
  if (s.tests.avgPct !== null && s.tests.avgPct < ATTENTION_RULES.testPct) out.push('tests');
  return out;
}
